import mongoose from "mongoose";
import { ENV } from "../../config/env.js";
import { findProblem, SUPPORTED_LANGUAGES } from "../../data/problems.js";
import Session, { ACTIVE_SESSION_STATUSES } from "../../models/Session.js";
import Submission from "../../models/Submission.js";
import User from "../../models/User.js";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../../utils/errors.js";
import { emitSessionLifecycleEvent, getUserSessionRole } from "../sessionService.js";
import { PistonProvider } from "./PistonProvider.js";
import { Judge0Provider } from "./Judge0Provider.js";
import { compareOutputs } from "./comparator.js";
import { buildTestHarness, parseHarnessStdout } from "./adapters.js";

/** @type {PistonProvider | Judge0Provider | any | null} */
let activeProvider = null;

/**
 * Return configured execution provider instance (lazily constructed from ENV).
 */
export function getExecutionProvider() {
  if (activeProvider) return activeProvider;

  if (ENV.EXECUTION_PROVIDER === "judge0") {
    activeProvider = new Judge0Provider({
      baseUrl: ENV.EXECUTION_JUDGE0_URL,
      apiKey: ENV.EXECUTION_JUDGE0_API_KEY,
      apiHost: ENV.EXECUTION_JUDGE0_API_HOST,
      maxOutputBytes: ENV.EXECUTION_MAX_OUTPUT_BYTES,
    });
  } else {
    activeProvider = new PistonProvider({
      baseUrl: ENV.EXECUTION_PISTON_URL,
      apiKey: ENV.EXECUTION_PISTON_API_KEY,
      maxOutputBytes: ENV.EXECUTION_MAX_OUTPUT_BYTES,
    });
  }

  return activeProvider;
}

/**
 * Inject a custom or mocked execution provider for deterministic automated testing.
 * @param {any} provider
 */
export function setExecutionProviderForTest(provider) {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("setExecutionProviderForTest is only permitted in test environment");
  }
  activeProvider = provider;
}

function validateLanguageAndCode(language, code) {
  if (!SUPPORTED_LANGUAGES.includes(language)) {
    throw new ValidationError(
      `Unsupported language "${language}". Supported languages: ${SUPPORTED_LANGUAGES.join(", ")}.`
    );
  }
  if (!code || typeof code !== "string" || !code.trim()) {
    throw new ValidationError("Source code cannot be empty.");
  }
  const codeBytes = Buffer.byteLength(code, "utf8");
  if (codeBytes > ENV.EXECUTION_MAX_CODE_BYTES) {
    throw new ValidationError(
      `Source code exceeds the maximum allowed size of ${ENV.EXECUTION_MAX_CODE_BYTES} bytes.`
    );
  }
}

export async function listSupportedLanguages() {
  const provider = getExecutionProvider();
  const languages = await provider.getLanguages();
  return {
    provider: provider.name || ENV.EXECUTION_PROVIDER,
    languages,
  };
}

/**
 * Run user code either directly (custom stdin / scratchpad) or against a problem's public test cases.
 * @param {{ language: string, code: string, stdin?: string, problemId?: string, useCustomInput?: boolean }} params
 */
export async function runCodeService({
  language,
  code,
  stdin = "",
  problemId,
  useCustomInput = false,
}) {
  validateLanguageAndCode(language, code);
  const provider = getExecutionProvider();

  // Direct execution mode (custom stdin or scratchpad without problem harness)
  if (!problemId || useCustomInput) {
    const result = await provider.execute({
      language,
      code,
      stdin,
      timeoutMs: ENV.EXECUTION_TIMEOUT_MS,
    });
    return {
      ...result,
      mode: "custom",
      testResults: [],
      passedTests: 0,
      totalTests: 0,
    };
  }

  const problem = findProblem(problemId);
  if (!problem) {
    throw new ValidationError(`Problem "${problemId}" not found.`);
  }

  const publicCases = problem.testCases.filter((tc) => tc.isPublic);
  return executeWithTestCases({
    provider,
    language,
    code,
    problem,
    testCases: publicCases,
    includePrivateOutputs: false,
  });
}

/**
 * Submit a solution against ALL (public + server-side private) test cases and persist the Submission.
 * Private expected outputs are NEVER leaked in the response.
 * @param {{ user: any, language: string, code: string, problemId: string, sessionId?: string | null }} params
 */
export async function submitSolutionService({ user, language, code, problemId, sessionId = null }) {
  validateLanguageAndCode(language, code);

  const problem = findProblem(problemId);
  if (!problem) {
    throw new ValidationError(`Problem "${problemId}" not found.`);
  }

  let validatedSessionId = null;
  if (sessionId) {
    if (!mongoose.Types.ObjectId.isValid(sessionId)) {
      throw new ValidationError("Invalid session ID format.");
    }
    const session = await Session.findById(sessionId);
    if (!session) {
      throw new NotFoundError("Session not found.");
    }
    if (getUserSessionRole(session, user._id) === "none") {
      throw new ForbiddenError("You are not a member of this session.");
    }
    if (!ACTIVE_SESSION_STATUSES.includes(session.status)) {
      throw new ConflictError("Cannot submit solutions to a completed or expired session.");
    }
    validatedSessionId = session._id;
  }

  const provider = getExecutionProvider();
  const judged = await executeWithTestCases({
    provider,
    language,
    code,
    problem,
    testCases: problem.testCases,
    includePrivateOutputs: false,
  });

  // Do not persist failed provider outages into user submission history or acceptance rate
  if (judged.status === "service_unavailable") {
    return {
      ...judged,
      submissionId: null,
      createdAt: new Date().toISOString(),
    };
  }

  const submission = await Submission.create({
    userId: user._id,
    sessionId: validatedSessionId,
    problemId: problem.id,
    language,
    code,
    status: judged.status,
    passedTests: judged.passedTests,
    totalTests: judged.totalTests,
    executionTime: judged.executionTime,
    memory: judged.memory,
    stdout: judged.stdout,
    stderr: judged.stderr,
    compileOutput: judged.compileOutput,
    testResults: judged.testResults,
  });

  if (validatedSessionId) {
    emitSessionLifecycleEvent({
      sessionId: validatedSessionId.toString(),
      type: "session:submission_created",
      payload: {
        submissionId: submission._id.toString(),
        problemId: problem.id,
        problemTitle: problem.title,
        language,
        status: judged.status,
        passedTests: judged.passedTests,
        totalTests: judged.totalTests,
        submittedBy: {
          clerkId: user.clerkId,
          name: user.name,
        },
        createdAt: submission.createdAt,
      },
    });
  }

  // Record solved problem on the user profile if Accepted (idempotent)
  if (judged.status === "accepted") {
    const alreadySolved = (user.solvedProblems || []).some((sp) => sp.problemId === problem.id);
    if (!alreadySolved) {
      await User.updateOne(
        { _id: user._id },
        {
          $push: {
            solvedProblems: {
              problemId: problem.id,
              language,
              solvedAt: new Date(),
            },
          },
        }
      );
    }
  }

  return {
    ...judged,
    submissionId: submission._id.toString(),
    createdAt: submission.createdAt,
  };
}

/**
 * Run wrapped harness and grade each test case using the problem's comparison strategy.
 * @param {{ provider: any, language: string, code: string, problem: import("../../data/problems.js").ProblemDefinition, testCases: import("../../data/problems.js").ProblemTestCase[], includePrivateOutputs: boolean }} params
 */
async function executeWithTestCases({
  provider,
  language,
  code,
  problem,
  testCases,
  includePrivateOutputs,
}) {
  const wrappedCode = buildTestHarness({ language, code, problem, testCases });
  const raw = await provider.execute({
    language,
    code: wrappedCode,
    stdin: "",
    timeoutMs: Math.min(ENV.EXECUTION_TIMEOUT_MS, Math.max(problem.timeLimitMs * 2, 5000)),
  });

  if (!raw.success) {
    return {
      success: false,
      status: raw.status,
      stdout: raw.stdout || "",
      stderr: raw.stderr || "",
      compileOutput: raw.compileOutput || "",
      executionTime: raw.executionTime ?? null,
      memory: raw.memory ?? null,
      exitCode: raw.exitCode ?? 1,
      passedTests: 0,
      totalTests: testCases.length,
      testResults: [],
    };
  }

  const { userStdout, parsed } = parseHarnessStdout(raw.stdout || "");

  if (!parsed || parsed.error || !Array.isArray(parsed.results)) {
    return {
      success: false,
      status: "runtime_error",
      stdout: userStdout,
      stderr:
        parsed?.error ||
        raw.stderr ||
        `Could not evaluate solution. Ensure function '${problem.functionName}' is defined with the expected signature.`,
      compileOutput: raw.compileOutput || "",
      executionTime: raw.executionTime ?? null,
      memory: raw.memory ?? null,
      exitCode: 1,
      passedTests: 0,
      totalTests: testCases.length,
      testResults: [],
    };
  }

  let passedTests = 0;
  let hasRuntimeError = false;
  let totalCaseTime = 0;
  let hasMeasuredTime = false;

  const testResults = testCases.map((tc, index) => {
    const res = parsed.results[index];
    const showDetails = tc.isPublic || includePrivateOutputs;

    if (typeof res?.timeMs === "number" && Number.isFinite(res.timeMs)) {
      totalCaseTime += res.timeMs;
      hasMeasuredTime = true;
    }

    if (!res || !res.ok) {
      hasRuntimeError = true;
      return {
        index,
        isPublic: tc.isPublic,
        passed: false,
        input: showDetails ? tc.displayInput : "Hidden test case",
        expected: showDetails ? tc.displayOutput : "Hidden",
        actual: "",
        error: res?.error || "Runtime error during test execution.",
        executionTime: typeof res?.timeMs === "number" ? res.timeMs : null,
      };
    }

    const passed = compareOutputs(
      res.value,
      tc.expected,
      problem.comparisonStrategy,
      problem.floatTolerance
    );
    if (passed) passedTests += 1;

    return {
      index,
      isPublic: tc.isPublic,
      passed,
      input: showDetails ? tc.displayInput : "Hidden test case",
      expected: showDetails ? tc.displayOutput : "Hidden",
      actual: showDetails
        ? res.value === undefined
          ? "undefined"
          : JSON.stringify(res.value)
        : passed
          ? "Matched"
          : "Mismatch",
      error: "",
      executionTime: typeof res?.timeMs === "number" ? res.timeMs : null,
    };
  });

  const allPassed = passedTests === testCases.length && !hasRuntimeError;
  const status = hasRuntimeError ? "runtime_error" : allPassed ? "accepted" : "wrong_answer";

  return {
    success: allPassed,
    status,
    stdout: userStdout,
    stderr: raw.stderr || "",
    compileOutput: raw.compileOutput || "",
    executionTime:
      raw.executionTime !== null && raw.executionTime !== undefined
        ? raw.executionTime
        : hasMeasuredTime
          ? Math.round(totalCaseTime * 100) / 100
          : null,
    memory: raw.memory ?? null,
    exitCode: allPassed ? 0 : 1,
    passedTests,
    totalTests: testCases.length,
    testResults,
  };
}

import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import Submission from "../models/Submission.js";
import User from "../models/User.js";
import { compareOutputs } from "../services/execution/comparator.js";
import { HARNESS_MARKER } from "../services/execution/adapters.js";
import { PistonProvider } from "../services/execution/PistonProvider.js";
import { Judge0Provider } from "../services/execution/Judge0Provider.js";
import { resolveJavaFilename } from "../services/execution/utils.js";
import { setExecutionProviderForTest } from "../services/execution/executionService.js";
import {
  clearTestDatabase,
  configureMockStreamAdapter,
  configureTestAuth,
  startTestDatabase,
  stopTestDatabase,
} from "./testHelpers.js";

const TOKENS = {
  devToken: {
    clerkId: "exec_dev_1",
    firstName: "Devon",
    lastName: "Coder",
    email: "devon@example.com",
  },
  hostToken: {
    clerkId: "exec_host_1",
    firstName: "Helena",
    lastName: "Interviewer",
    email: "helena@example.com",
  },
  outsiderToken: {
    clerkId: "exec_outsider_1",
    firstName: "Oscar",
    lastName: "Outsider",
    email: "oscar@example.com",
  },
};

describe("Phase 4: Execution Service, Providers, Comparators & Judging", () => {
  const app = createApp();

  beforeAll(async () => {
    await startTestDatabase();
    configureTestAuth(TOKENS);
    configureMockStreamAdapter();
  });

  beforeEach(async () => {
    await clearTestDatabase();
    setExecutionProviderForTest(null);
  });

  afterAll(async () => {
    setExecutionProviderForTest(null);
    await stopTestDatabase();
  });

  describe("Comparator & Java filename utilities", () => {
    it("compares numbers, strings, booleans, floats, unordered arrays, and nested arrays", () => {
      expect(compareOutputs([1, 0], [0, 1], "unorderedArray")).toBe(true);
      expect(compareOutputs([0, 2], [0, 1], "unorderedArray")).toBe(false);
      expect(
        compareOutputs(
          [
            [2, 1],
            [3, 4],
          ],
          [
            [4, 3],
            [1, 2],
          ],
          "nestedArray"
        )
      ).toBe(true);
      expect(compareOutputs(0.3000001, 0.3, "floatTolerance", 1e-5)).toBe(true);
      expect(compareOutputs(true, true, "boolean")).toBe(true);
      expect(compareOutputs("true", true, "boolean")).toBe(false);
    });

    it("resolves Java class names to matching .java filenames", () => {
      expect(resolveJavaFilename("public class Solution { }")).toBe("Solution.java");
      expect(resolveJavaFilename("class CustomRunner { }")).toBe("CustomRunner.java");
      expect(resolveJavaFilename("// no class")).toBe("Main.java");
    });

    it("generates valid JS, Python, and Java test harnesses for every problem in the catalog", async () => {
      const { PROBLEMS, SUPPORTED_LANGUAGES } = await import("../data/problems.js");
      const { buildTestHarness } = await import("../services/execution/adapters.js");

      for (const problem of Object.values(PROBLEMS)) {
        for (const lang of SUPPORTED_LANGUAGES) {
          const harness = buildTestHarness({
            language: lang,
            code: problem.starterCode[lang],
            problem,
            testCases: problem.testCases,
          });

          expect(harness).toContain(HARNESS_MARKER);
          expect(harness).toContain(problem.functionName);
          if (lang === "java") {
            expect(harness).toContain("public class Main");
          }
        }
      }
    });
  });

  describe("Provider adapters (Piston & Judge0)", () => {
    it("PistonProvider resolves runtimes dynamically and separates compilation vs runtime errors", async () => {
      const mockFetch = async (url) => {
        if (String(url).endsWith("/runtimes")) {
          return {
            ok: true,
            json: async () => [{ language: "java", version: "17.0.2", aliases: [] }],
          };
        }
        return {
          ok: true,
          json: async () => ({
            compile: { code: 1, stderr: "Main.java:3: error: ';' expected" },
            run: { code: 0, stdout: "", stderr: "" },
          }),
        };
      };

      const provider = new PistonProvider({
        baseUrl: "http://mock-piston.local/api/v2",
        fetchImpl: /** @type {any} */ (mockFetch),
      });

      const res = await provider.execute({
        language: "java",
        code: "public class Main { public static void main(String[] a){ int x = 1 } }",
      });

      expect(res.success).toBe(false);
      expect(res.status).toBe("compilation_error");
      expect(res.compileOutput).toContain("';' expected");
    });

    it("Judge0Provider encodes Base64, decodes output, and reports timing/memory when provided", async () => {
      const mockFetch = async (url) => {
        if (String(url).endsWith("/languages")) {
          return {
            ok: true,
            json: async () => [{ id: 71, name: "Python (3.11.2)" }],
          };
        }
        return {
          ok: true,
          json: async () => ({
            status: { id: 3, description: "Accepted" },
            stdout: Buffer.from("hello world\n").toString("base64"),
            stderr: null,
            compile_output: null,
            time: "0.024",
            memory: 3540,
            exit_code: 0,
          }),
        };
      };

      const provider = new Judge0Provider({
        baseUrl: "http://mock-judge0.local",
        fetchImpl: /** @type {any} */ (mockFetch),
      });

      const res = await provider.execute({
        language: "python",
        code: 'print("hello world")',
      });

      expect(res.success).toBe(true);
      expect(res.status).toBe("accepted");
      expect(res.stdout).toBe("hello world\n");
      expect(res.executionTime).toBe(24);
      expect(res.memory).toBe(3540);
    });
  });

  describe("Execution & Judging REST API", () => {
    it("hides private test cases in GET /api/problems/:id", async () => {
      const res = await request(app)
        .get("/api/problems/two-sum")
        .set("Authorization", "Bearer devToken");

      expect(res.status).toBe(200);
      expect(res.body.problem.publicTestCases.length).toBe(3);
      expect(res.body.problem.privateTestCaseCount).toBeGreaterThan(0);
      expect(res.body.problem.testCases).toBeUndefined();
    });

    it("rejects unsupported languages and empty code with 400", async () => {
      const badLang = await request(app)
        .post("/api/execution/run")
        .set("Authorization", "Bearer devToken")
        .send({ language: "cobol", code: "DISPLAY 'HI'." });
      expect(badLang.status).toBe(400);

      const emptyCode = await request(app)
        .post("/api/execution/run")
        .set("Authorization", "Bearer devToken")
        .send({ language: "javascript", code: "   " });
      expect(emptyCode.status).toBe(400);
    });

    it("reports service_unavailable without reporting success when provider fails", async () => {
      setExecutionProviderForTest({
        name: "mock",
        getLanguages: async () => [],
        execute: async () => ({
          success: false,
          status: "service_unavailable",
          stdout: "",
          stderr: "Execution sandbox unreachable",
          compileOutput: "",
          executionTime: null,
          memory: null,
          exitCode: null,
        }),
      });

      const res = await request(app)
        .post("/api/execution/run")
        .set("Authorization", "Bearer devToken")
        .send({ language: "javascript", code: "console.log(1)", useCustomInput: true });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(false);
      expect(res.body.status).toBe("service_unavailable");
    });

    it("grades Submit Solution across public + private tests, persists submission, updates solvedProblems, and hides private expected values", async () => {
      setExecutionProviderForTest({
        name: "mock",
        getLanguages: async () => [],
        execute: async () => ({
          success: true,
          status: "accepted",
          stdout: `debug log\n${HARNESS_MARKER}${JSON.stringify({
            results: [
              { ok: true, value: [1, 0], timeMs: 1 }, // reversed order still valid for unorderedArray!
              { ok: true, value: [1, 2], timeMs: 1 },
              { ok: true, value: [0, 1], timeMs: 1 },
              { ok: true, value: [2, 4], timeMs: 1 },
              { ok: true, value: [0, 3], timeMs: 1 },
              { ok: true, value: [2, 3], timeMs: 1 },
            ],
          })}`,
          stderr: "",
          compileOutput: "",
          executionTime: 12,
          memory: 4096,
          exitCode: 0,
        }),
      });

      const submitRes = await request(app)
        .post("/api/execution/submit")
        .set("Authorization", "Bearer devToken")
        .send({
          problemId: "two-sum",
          language: "javascript",
          code: "function twoSum(nums, target) { return [0, 1]; }",
        });

      expect(submitRes.status).toBe(200);
      expect(submitRes.body.success).toBe(true);
      expect(submitRes.body.status).toBe("accepted");
      expect(submitRes.body.passedTests).toBe(6);
      expect(submitRes.body.totalTests).toBe(6);
      expect(submitRes.body.stdout).toBe("debug log");
      expect(submitRes.body.submissionId).toBeTruthy();

      // Verify private test cases do NOT expose expected answers
      const hiddenCase = submitRes.body.testResults.find((t) => !t.isPublic);
      expect(hiddenCase).toBeDefined();
      expect(hiddenCase.expected).toBe("Hidden");

      const savedSub = await Submission.findById(submitRes.body.submissionId);
      expect(savedSub).not.toBeNull();
      expect(savedSub?.status).toBe("accepted");

      const user = await User.findOne({ clerkId: "exec_dev_1" });
      expect(user?.solvedProblems.some((s) => s.problemId === "two-sum")).toBe(true);
    });

    it("returns wrong_answer when a test case fails and persists submission", async () => {
      setExecutionProviderForTest({
        name: "mock",
        getLanguages: async () => [],
        execute: async () => ({
          success: true,
          status: "accepted",
          stdout: `${HARNESS_MARKER}${JSON.stringify({
            results: [
              { ok: true, value: [0, 1], timeMs: 1 },
              { ok: true, value: [9, 9], timeMs: 1 },
              { ok: true, value: [0, 1], timeMs: 1 },
              { ok: true, value: [2, 4], timeMs: 1 },
              { ok: true, value: [0, 3], timeMs: 1 },
              { ok: true, value: [2, 3], timeMs: 1 },
            ],
          })}`,
          stderr: "",
          compileOutput: "",
          executionTime: 9,
          memory: 3200,
          exitCode: 0,
        }),
      });

      const res = await request(app)
        .post("/api/execution/submit")
        .set("Authorization", "Bearer devToken")
        .send({
          problemId: "two-sum",
          language: "python",
          code: "def twoSum(nums, target): return [0, 1]",
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(false);
      expect(res.body.status).toBe("wrong_answer");
      expect(res.body.passedTests).toBe(5);
      expect(res.body.totalTests).toBe(6);
    });

    it("handles compilation errors, runtime errors, and timeouts", async () => {
      for (const expectedStatus of ["compilation_error", "runtime_error", "time_limit_exceeded"]) {
        setExecutionProviderForTest({
          name: "mock",
          getLanguages: async () => [],
          execute: async () => ({
            success: false,
            status: expectedStatus,
            stdout: "",
            stderr: expectedStatus === "compilation_error" ? "" : `Simulated ${expectedStatus}`,
            compileOutput: expectedStatus === "compilation_error" ? "Syntax error" : "",
            executionTime: null,
            memory: null,
            exitCode: 1,
          }),
        });

        const res = await request(app)
          .post("/api/execution/run")
          .set("Authorization", "Bearer devToken")
          .send({
            problemId: "two-sum",
            language: "java",
            code: "class Solution {}",
          });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(false);
        expect(res.body.status).toBe(expectedStatus);
      }
    });

    it("does not persist service_unavailable outages into submission history", async () => {
      setExecutionProviderForTest({
        name: "mock",
        getLanguages: async () => [],
        execute: async () => ({
          success: false,
          status: "service_unavailable",
          stdout: "",
          stderr: "Upstream sandbox offline",
          compileOutput: "",
          executionTime: null,
          memory: null,
          exitCode: null,
        }),
      });

      const res = await request(app)
        .post("/api/execution/submit")
        .set("Authorization", "Bearer devToken")
        .send({
          problemId: "two-sum",
          language: "javascript",
          code: "function twoSum(nums, target) { return [0, 1]; }",
        });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe("service_unavailable");
      expect(res.body.submissionId).toBeNull();
      expect(await Submission.countDocuments({})).toBe(0);
    });

    it("prevents cross-session submission injection and shares session submissions with interviewer", async () => {
      const created = await request(app)
        .post("/api/sessions")
        .set("Authorization", "Bearer hostToken")
        .send({ problemId: "two-sum" });
      const sessionId = created.body.session._id;

      await request(app)
        .post(`/api/sessions/${sessionId}/join`)
        .set("Authorization", "Bearer devToken");

      setExecutionProviderForTest({
        name: "mock",
        getLanguages: async () => [],
        execute: async () => ({
          success: true,
          status: "accepted",
          stdout: `${HARNESS_MARKER}${JSON.stringify({
            results: [
              { ok: true, value: [0, 1], timeMs: 1 },
              { ok: true, value: [1, 2], timeMs: 1 },
              { ok: true, value: [0, 1], timeMs: 1 },
              { ok: true, value: [2, 4], timeMs: 1 },
              { ok: true, value: [0, 3], timeMs: 1 },
              { ok: true, value: [2, 3], timeMs: 1 },
            ],
          })}`,
          stderr: "",
          compileOutput: "",
          executionTime: 10,
          memory: 4000,
          exitCode: 0,
        }),
      });

      // Outsider CANNOT submit against someone else's session
      const outsiderSubmit = await request(app)
        .post("/api/execution/submit")
        .set("Authorization", "Bearer outsiderToken")
        .send({
          problemId: "two-sum",
          language: "javascript",
          code: "function twoSum() { return [0, 1]; }",
          sessionId,
        });
      expect(outsiderSubmit.status).toBe(403);

      // Candidate submits against the session
      const candSubmit = await request(app)
        .post("/api/execution/submit")
        .set("Authorization", "Bearer devToken")
        .send({
          problemId: "two-sum",
          language: "javascript",
          code: "function twoSum() { return [0, 1]; }",
          sessionId,
        });
      expect(candSubmit.status).toBe(200);
      expect(candSubmit.body.status).toBe("accepted");

      // Host (interviewer) CAN view candidate's session submissions
      const hostHistory = await request(app)
        .get(`/api/submissions?sessionId=${sessionId}`)
        .set("Authorization", "Bearer hostToken");
      expect(hostHistory.status).toBe(200);
      expect(hostHistory.body.submissions.length).toBe(1);
      expect(hostHistory.body.submissions[0].userId.name).toBe("Devon Coder");

      // Outsider CANNOT view session submissions
      const outsiderHistory = await request(app)
        .get(`/api/submissions?sessionId=${sessionId}`)
        .set("Authorization", "Bearer outsiderToken");
      expect(outsiderHistory.status).toBe(403);
    });

    it("Judge0Provider normalizes non-Main public Java classes for Main.java compilation", async () => {
      let sentSource = "";
      const mockFetch = async (url, opts) => {
        if (String(url).endsWith("/languages")) {
          return { ok: true, json: async () => [{ id: 62, name: "Java (OpenJDK 17)" }] };
        }
        const body = JSON.parse(opts.body);
        sentSource = Buffer.from(body.source_code, "base64").toString("utf8");
        return {
          ok: true,
          json: async () => ({
            status: { id: 3, description: "Accepted" },
            stdout: Buffer.from("ok").toString("base64"),
            stderr: null,
            compile_output: null,
            time: "0.05",
            memory: 10240,
            exit_code: 0,
          }),
        };
      };

      const provider = new Judge0Provider({
        baseUrl: "http://mock-judge0.local",
        fetchImpl: /** @type {any} */ (mockFetch),
      });

      const res = await provider.execute({
        language: "java",
        code: 'public class Solution { public static void main(String[] a) { System.out.println("ok"); } }',
      });
      expect(res.success).toBe(true);
      expect(sentSource).toContain("public class Main");
    });
  });
});

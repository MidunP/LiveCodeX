export const HARNESS_MARKER = "__LIVECODEX_JUDGE_RESULTS__:";

/**
 * Build a language-specific test harness wrapping user code to execute structured test cases
 * and emit JSON results on a sentinel line while preserving user stdout.
 * @param {{ language: string, code: string, problem: import("../../data/problems.js").ProblemDefinition, testCases: import("../../data/problems.js").ProblemTestCase[] }} params
 */
export function buildTestHarness({ language, code, problem, testCases }) {
  const serializedCases = JSON.stringify(testCases.map((tc) => tc.input));

  if (language === "javascript") {
    return buildJavaScriptHarness(code, problem, serializedCases);
  }
  if (language === "python") {
    return buildPythonHarness(code, problem, serializedCases);
  }
  if (language === "java") {
    return buildJavaHarness(code, problem, testCases);
  }
  throw new Error(`No test harness adapter available for language "${language}"`);
}

function buildJavaScriptHarness(userCode, problem, serializedCases) {
  const fn = problem.functionName;
  const inPlaceIdx = typeof problem.inPlaceParamIndex === "number" ? problem.inPlaceParamIndex : -1;

  return `${userCode}

;(function __livecodexHarness() {
  const __cases = ${serializedCases};
  const __results = [];
  const __fn = typeof ${fn} === "function" ? ${fn} : null;
  if (!__fn) {
    process.stdout.write("\\n${HARNESS_MARKER}" + JSON.stringify({ error: "Function '${fn}' is not defined." }) + "\\n");
    return;
  }
  for (let i = 0; i < __cases.length; i++) {
    const args = JSON.parse(JSON.stringify(__cases[i]));
    const start = Date.now();
    try {
      const ret = __fn(...args);
      const value = ${inPlaceIdx} >= 0 ? args[${inPlaceIdx}] : ret;
      __results.push({ ok: true, value, timeMs: Date.now() - start });
    } catch (err) {
      __results.push({ ok: false, error: err && err.message ? err.message : String(err), timeMs: Date.now() - start });
    }
  }
  process.stdout.write("\\n${HARNESS_MARKER}" + JSON.stringify({ results: __results }) + "\\n");
})();
`;
}

function buildPythonHarness(userCode, problem, serializedCases) {
  const fn = problem.functionName;
  const inPlaceIdx = typeof problem.inPlaceParamIndex === "number" ? problem.inPlaceParamIndex : -1;

  return `${userCode}

import json as __lcx_json
import copy as __lcx_copy
import time as __lcx_time

def __livecodex_harness():
    __cases = __lcx_json.loads(${JSON.stringify(serializedCases)})
    __fn = globals().get(${JSON.stringify(fn)})
    if not callable(__fn):
        print("\\n${HARNESS_MARKER}" + __lcx_json.dumps({"error": "Function '${fn}' is not defined."}))
        return
    __results = []
    for __raw_args in __cases:
        __args = __lcx_copy.deepcopy(__raw_args)
        __start = __lcx_time.perf_counter()
        try:
            __ret = __fn(*__args)
            __val = __args[${inPlaceIdx}] if ${inPlaceIdx} >= 0 else __ret
            __results.append({"ok": True, "value": __val, "timeMs": round((__lcx_time.perf_counter() - __start) * 1000, 2)})
        except Exception as __exc:
            __results.append({"ok": False, "error": str(__exc), "timeMs": round((__lcx_time.perf_counter() - __start) * 1000, 2)})
    print("\\n${HARNESS_MARKER}" + __lcx_json.dumps({"results": __results}))

__livecodex_harness()
`;
}

function escapeJavaString(str) {
  return String(str)
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\n/g, "\\n")
    .replace(/\r/g, "\\r");
}

function toJavaLiteral(value, type) {
  if (type === "int") return String(Number(value));
  if (type === "boolean") return value ? "true" : "false";
  if (type === "string") return `"${escapeJavaString(value)}"`;
  if (type === "int[]") {
    const items = Array.isArray(value) ? value.map((v) => String(Number(v))).join(", ") : "";
    return `new int[]{${items}}`;
  }
  if (type === "char[]") {
    const items = Array.isArray(value)
      ? value.map((c) => `'${String(c).replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`).join(", ")
      : "";
    return `new char[]{${items}}`;
  }
  return "null";
}

function toJavaJsonSerializer(expr, type) {
  if (type === "int" || type === "boolean") return `String.valueOf(${expr})`;
  if (type === "string") return `__jsonStr(${expr})`;
  if (type === "int[]") return `__jsonIntArr(${expr})`;
  if (type === "char[]") return `__jsonCharArr(${expr})`;
  return `"null"`;
}

function buildJavaHarness(userCode, problem, testCases) {
  // Strip any existing `public` modifier on Solution so Main can be the public entry class
  const sanitizedUserCode = userCode.replace(/\bpublic\s+class\s+Solution\b/, "class Solution");
  const fn = problem.functionName;
  const inPlaceIdx = typeof problem.inPlaceParamIndex === "number" ? problem.inPlaceParamIndex : -1;

  const caseBlocks = testCases
    .map((tc, idx) => {
      const argDecls = problem.paramTypes
        .map((t, i) => {
          const javaType = t === "string" ? "String" : t;
          return `${javaType} a${i} = ${toJavaLiteral(tc.input[i], t)};`;
        })
        .join(" ");
      const argNames = problem.paramTypes.map((_, i) => `a${i}`).join(", ");

      let callStmt;
      let resultJsonExpr;
      if (inPlaceIdx >= 0) {
        callStmt = `Solution.${fn}(${argNames});`;
        resultJsonExpr = toJavaJsonSerializer(`a${inPlaceIdx}`, problem.paramTypes[inPlaceIdx]);
      } else {
        const retJavaType = problem.returnType === "string" ? "String" : problem.returnType;
        callStmt = `${retJavaType} res = Solution.${fn}(${argNames});`;
        resultJsonExpr = toJavaJsonSerializer("res", problem.returnType);
      }

      return `    try {
      long __s = System.nanoTime();
      ${argDecls}
      ${callStmt}
      long __ms = (System.nanoTime() - __s) / 1_000_000L;
      if (${idx} > 0) __sb.append(",");
      __sb.append("{\\"ok\\":true,\\"value\\":").append(${resultJsonExpr}).append(",\\"timeMs\\":").append(__ms).append("}");
    } catch (Throwable __e) {
      if (${idx} > 0) __sb.append(",");
      __sb.append("{\\"ok\\":false,\\"error\\":").append(__jsonStr(__e.getMessage() != null ? __e.getMessage() : __e.toString())).append("}");
    }`;
    })
    .join("\n");

  return `${sanitizedUserCode}

public class Main {
  private static String __jsonStr(String s) {
    if (s == null) return "null";
    return "\\"" + s.replace("\\\\", "\\\\\\\\").replace("\\"", "\\\\\\"").replace("\\n", "\\\\n").replace("\\r", "\\\\r") + "\\"";
  }

  private static String __jsonIntArr(int[] arr) {
    if (arr == null) return "null";
    StringBuilder sb = new StringBuilder("[");
    for (int i = 0; i < arr.length; i++) {
      if (i > 0) sb.append(",");
      sb.append(arr[i]);
    }
    sb.append("]");
    return sb.toString();
  }

  private static String __jsonCharArr(char[] arr) {
    if (arr == null) return "null";
    StringBuilder sb = new StringBuilder("[");
    for (int i = 0; i < arr.length; i++) {
      if (i > 0) sb.append(",");
      sb.append(__jsonStr(String.valueOf(arr[i])));
    }
    sb.append("]");
    return sb.toString();
  }

  public static void main(String[] args) {
    StringBuilder __sb = new StringBuilder("{\\"results\\":[");
${caseBlocks}
    __sb.append("]}");
    System.out.println("\\n${HARNESS_MARKER}" + __sb.toString());
  }
}
`;
}

/**
 * Parse sentinel JSON output from wrapped execution stdout and separate user console stdout.
 * @param {string} rawStdout
 */
export function parseHarnessStdout(rawStdout) {
  const idx = rawStdout.lastIndexOf(HARNESS_MARKER);
  if (idx === -1) {
    return {
      userStdout: rawStdout.trim(),
      parsed: null,
    };
  }

  const userStdout = rawStdout.slice(0, idx).trim();
  const jsonLine = rawStdout
    .slice(idx + HARNESS_MARKER.length)
    .split(/\r?\n/)[0]
    .trim();

  try {
    return {
      userStdout,
      parsed: JSON.parse(jsonLine),
    };
  } catch {
    return {
      userStdout,
      parsed: null,
    };
  }
}

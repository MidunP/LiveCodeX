/**
 * Compare actual execution output against expected test case result using problem strategy.
 * Supports strings, numbers, arrays, nested arrays, booleans, float tolerances, and order-independent arrays.
 * @param {unknown} actual
 * @param {unknown} expected
 * @param {"exact"|"unorderedArray"|"nestedArray"|"floatTolerance"|"boolean"|"string"|"number"} [strategy]
 * @param {number} [tolerance]
 * @returns {boolean}
 */
export function compareOutputs(actual, expected, strategy = "exact", tolerance = 1e-6) {
  if (strategy === "boolean") {
    return Boolean(actual) === Boolean(expected) && typeof actual === "boolean";
  }

  if (strategy === "number") {
    return typeof actual === "number" && typeof expected === "number" && actual === expected;
  }

  if (strategy === "floatTolerance") {
    if (typeof actual !== "number" || typeof expected !== "number") return false;
    if (Number.isNaN(actual) || Number.isNaN(expected)) return false;
    return Math.abs(actual - expected) <= tolerance;
  }

  if (strategy === "string") {
    return typeof actual === "string" && typeof expected === "string" && actual === expected;
  }

  if (strategy === "unorderedArray") {
    if (!Array.isArray(actual) || !Array.isArray(expected)) return false;
    if (actual.length !== expected.length) return false;
    const norm = (arr) =>
      arr.map((item) => JSON.stringify(item)).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    const sortedActual = norm(actual);
    const sortedExpected = norm(expected);
    return sortedActual.every((val, i) => val === sortedExpected[i]);
  }

  if (strategy === "nestedArray") {
    if (!Array.isArray(actual) || !Array.isArray(expected)) return false;
    if (actual.length !== expected.length) return false;
    const normalizeInner = (sub) =>
      Array.isArray(sub)
        ? [...sub].sort((a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0))
        : sub;
    const normActual = actual.map((sub) => JSON.stringify(normalizeInner(sub))).sort();
    const normExpected = expected.map((sub) => JSON.stringify(normalizeInner(sub))).sort();
    return normActual.every((val, i) => val === normExpected[i]);
  }

  return deepEqual(actual, expected);
}

/**
 * Strict recursive deep equality for JSON-serializable values.
 * @param {unknown} a
 * @param {unknown} b
 * @returns {boolean}
 */
function deepEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;

  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((item, idx) => deepEqual(item, b[idx]));
  }

  if (typeof a === "object" && typeof b === "object") {
    const aKeys = Object.keys(a);
    const bKeys = Object.keys(b);
    if (aKeys.length !== bKeys.length) return false;
    return aKeys.every((k) => Object.prototype.hasOwnProperty.call(b, k) && deepEqual(a[k], b[k]));
  }

  return false;
}

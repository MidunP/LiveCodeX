/**
 * Truncate output string to byte limit cleanly.
 * @param {string} text
 * @param {number} maxBytes
 */
export function truncateOutput(text, maxBytes) {
  if (!text) return "";
  const buf = Buffer.from(text, "utf8");
  if (buf.length <= maxBytes) return text;
  const sliced = buf.subarray(0, maxBytes).toString("utf8");
  return `${sliced}\n...[output truncated at ${maxBytes} bytes]`;
}

/**
 * Determine the correct Java filename based on any public class declaration.
 * @param {string} code
 */
export function resolveJavaFilename(code) {
  const publicMatch = code.match(/\bpublic\s+(?:final\s+)?class\s+([A-Za-z_][A-Za-z0-9_]*)\b/);
  if (publicMatch?.[1]) return `${publicMatch[1]}.java`;
  const classMatch = code.match(/\bclass\s+([A-Za-z_][A-Za-z0-9_]*)\b/);
  if (classMatch?.[1]) return `${classMatch[1]}.java`;
  return "Main.java";
}

/**
 * Resolve source filename for a language.
 * @param {string} language
 * @param {string} code
 */
export function resolveFilename(language, code) {
  switch (language) {
    case "javascript":
      return "main.js";
    case "typescript":
      return "main.ts";
    case "python":
      return "main.py";
    case "java":
      return resolveJavaFilename(code);
    case "cpp":
      return "main.cpp";
    default:
      return "main.txt";
  }
}

export const LANGUAGE_METADATA = {
  javascript: { id: "javascript", name: "JavaScript", monacoLang: "javascript", extension: "js" },
  python: { id: "python", name: "Python", monacoLang: "python", extension: "py" },
  java: { id: "java", name: "Java", monacoLang: "java", extension: "java" },
  cpp: { id: "cpp", name: "C++", monacoLang: "cpp", extension: "cpp" },
  typescript: { id: "typescript", name: "TypeScript", monacoLang: "typescript", extension: "ts" },
};

import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "monaco-editor/esm/vs/editor/editor.api.js": path.resolve(
        __dirname,
        "src/features/collaboration/monacoApiShim.js"
      ),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/tests/setup.js"],
    include: ["src/tests/**/*.test.{js,jsx}"],
    server: {
      deps: {
        inline: ["y-monaco"],
      },
    },
  },
});

import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    globals: true,
    testTimeout: 30000,
    hookTimeout: 180000,
    globalSetup: ["./src/tests/globalSetup.js"],
    include: ["src/tests/**/*.test.js"],
    fileParallelism: false,
    pool: "forks",
  },
});

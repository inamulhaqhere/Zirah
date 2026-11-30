import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Integration tests run against the real local database (see src/test/setup-env.ts); no mocking.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "node",
    setupFiles: ["./src/test/setup-env.ts"],
    include: ["src/**/*.test.ts"],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // The suites create and delete their own rows; running them one file at a time keeps that deterministic.
    fileParallelism: false,
  },
});

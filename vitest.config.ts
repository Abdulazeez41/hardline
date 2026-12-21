import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@hardline/shared": path.resolve(__dirname, "packages/shared/src/index.ts"),
      "@hardline/security-engine": path.resolve(
        __dirname,
        "packages/security-engine/src/index.ts"
      ),
      "@hardline/mcp-core": path.resolve(
        __dirname,
        "packages/mcp-core/src/index.ts"
      ),
      "@hardline/ai": path.resolve(__dirname, "packages/ai/src/index.ts"),
      "@hardline/database": path.resolve(
        __dirname,
        "packages/database/src/index.ts"
      ),
    },
  },
  test: {
    globals: true,
    environment: "node",
    include: ["tests/**/*.test.ts"],
    testTimeout: 20000,
  },
});

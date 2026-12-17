import { defineConfig } from "vitest/config";

export default defineConfig({
  test: { include: process.env.FUZZ ? ["tests/fuzz/*.test.ts"] : ["tests/{unit,annotated}/*.test.ts"] },
});

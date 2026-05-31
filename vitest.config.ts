import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["**/*.test.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
      // 'server-only' is a Next.js runtime guard with no behaviour under test.
      "server-only": path.resolve(__dirname, "test/stubs/server-only.ts"),
    },
  },
});

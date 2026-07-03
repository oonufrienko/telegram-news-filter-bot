import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary"],
      exclude: [
        "src/index.ts",
        "src/runtime.ts",
        "src/session-cli.ts",
        "src/bot/adapter.ts",
        "src/telegram/**",
      ],
    },
  },
});

import { describe, expect, it } from "vitest";

import { applicationName } from "./index.js";

describe("project scaffold", () => {
  it("exports the application name", () => {
    expect(applicationName).toBe("telegram-news-filter-bot");
  });
});

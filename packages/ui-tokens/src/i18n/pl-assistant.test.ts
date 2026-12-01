import { describe, expect, it } from "vitest";
import { plAssistant } from "./pl-assistant";

describe("plAssistant load error", () => {
  it("does not show database jargon to regular users", () => {
    expect(plAssistant.loadFailed.toLowerCase()).not.toContain("migrac");
  });

  it("ends with a retry hint", () => {
    expect(plAssistant.loadFailed.endsWith("Spróbuj ponownie.")).toBe(true);
  });
});

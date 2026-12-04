import { describe, expect, it } from "vitest";
import { t } from "./index";

describe("mobile error and 404 screens copy", () => {
  it("every key used by the root ErrorBoundary and +not-found resolves to Polish text", () => {
    const keys = [
      "site.error.title",
      "site.notFound.title",
      "common.screenErrorLead",
      "common.screenNotFoundLead",
      "common.retry",
      "common.backToStart",
    ] as const;
    for (const key of keys) {
      const text = t(key);
      expect(text, key).not.toBe(key);
      expect(text.length, key).toBeGreaterThan(3);
    }
  });
});

describe("mobile race form save failure copy", () => {
  it("common.saveError resolves to Polish text", () => {
    expect(t("common.saveError")).not.toBe("common.saveError");
    expect(t("common.saveError").length).toBeGreaterThan(10);
  });
});

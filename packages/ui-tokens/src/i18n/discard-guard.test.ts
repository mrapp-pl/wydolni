import { describe, expect, it } from "vitest";
import { t, type MessageKey } from "./index";

describe("discard guard copy (phone forms)", () => {
  it("has Polish text for the alert and both forms", () => {
    const keys: MessageKey[] = ["common.discardTitle", "common.discardKeep", "common.discardAction", "journal.manual.discardConfirm", "shoes.add.discardConfirm"];
    for (const key of keys) expect(t(key)).not.toBe(key);
    expect(t("common.discardAction")).toBe("Odrzuć");
  });
});

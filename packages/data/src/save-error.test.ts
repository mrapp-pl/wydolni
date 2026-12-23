import { describe, expect, it } from "vitest";
import { saveErrorKind } from "./save-error";
import { AccountDataError } from "./supabase";

describe("saveErrorKind", () => {
  it.each([
    ["23514", "rejected"],
    ["22003", "rejected"],
    ["401", "session"],
    ["42501", "session"],
    ["PGRST301", "session"],
    ["503", "connection"],
    ["", "connection"],
    [undefined, "connection"],
  ])("database code %s = %s", (code, kind) => expect(saveErrorKind(new AccountDataError("activities", code, "x"))).toBe(kind));

  it("a full browser storage, and an error that has nothing to do with saving", () => {
    expect(saveErrorKind(Object.assign(new Error("x"), { name: "QuotaExceededError" }))).toBe("storage");
    expect(saveErrorKind(new Error("bug"))).toBeNull();
    expect(saveErrorKind("x")).toBeNull();
  });
});

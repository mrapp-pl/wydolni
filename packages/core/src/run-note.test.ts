import { describe, expect, it } from "vitest";
import { asksRunNote, runNoteChange } from "./run-note";

describe("asksRunNote (#2442)", () => {
  it("asks after a session marked done or changed, or one already run", () => {
    expect(asksRunNote({ status: "done", ran: false })).toBe(true);
    expect(asksRunNote({ status: "changed", ran: false })).toBe(true);
    expect(asksRunNote({ status: "planned", ran: true })).toBe(true);
  });

  it("does not ask before the run or for a skipped day", () => {
    expect(asksRunNote({ status: "planned", ran: false })).toBe(false);
    expect(asksRunNote({ status: "skipped", ran: true })).toBe(false);
  });
});

describe("runNoteChange (#2442)", () => {
  it("writes nothing when the field is skipped or unchanged", () => {
    expect(runNoteChange("", null)).toBeUndefined();
    expect(runNoteChange("  ", null)).toBeUndefined();
    expect(runNoteChange("Ciężkie nogi ", "Ciężkie nogi")).toBeUndefined();
  });

  it("trims a new note and clears an emptied one", () => {
    expect(runNoteChange(" Lekko dziś. ", null)).toBe("Lekko dziś.");
    expect(runNoteChange("", "Lekko dziś.")).toBeNull();
  });
});

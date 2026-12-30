import { describe, expect, it } from "vitest";
import { asksRunNote, loggedRunRowId, runNoteChange } from "./run-note";
import type { LoggedRuns } from "./today-focus";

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

describe("loggedRunRowId (#2442)", () => {
  const row = (status: "planned" | "done" | "changed" | "skipped", id = "am", plannedKm = 10) => ({ status, race: false, id, plannedKm });
  const runs = (km: number[], planDayIds: string[] = []): LoggedRuns => ({ count: km.length, distanceKm: km.reduce((s, x) => s + x, 0), planDayIds });
  const day = [row("done"), row("planned", "pm", 6)];

  it("the logged run is tied to its own session in either order of the rows", () => {
    for (const rows of [day, [...day].reverse()]) {
      expect(loggedRunRowId(rows, runs([10]))).toBe("am");
      expect(loggedRunRowId(rows, runs([10], ["am"]))).toBe("am");
      expect(loggedRunRowId(rows, runs([10, 6]))).toBe("pm");
      expect(loggedRunRowId(rows, undefined)).toBeNull();
    }
    const open = [row("planned", "pm", 6), row("planned", "am")];
    expect(loggedRunRowId(open, runs([10], ["am"]))).toBe("am");
    expect(loggedRunRowId([row("planned", "pm")], runs([8]))).toBe("pm");
    expect(loggedRunRowId([row("planned", "pm")], runs([8], ["yesterday"]))).toBeNull();
    expect(loggedRunRowId([row("skipped")], runs([5]))).toBe("am");
  });
});

import { describe, expect, it } from "vitest";
import { buildICalendar } from "./ical";
import type { StrengthPrescription } from "./strength";
import { strengthExerciseLine, strengthRangeEvents, strengthSessionEvent, type StrengthIcsSession } from "./strength-ics";

function rx(over: Partial<StrengthPrescription> = {}): StrengthPrescription {
  return {
    id: "p1", sessionId: "s1", position: 1, exercise: "Hip thrust", catalogKey: null, repsText: "8+8", sets: 3, rir: "rir2",
    tempo: "2011", restText: "150s", loadText: "40kg", coachComment: "", videoUrl: "", optional: false, ...over,
  };
}
function session(over: Partial<StrengthIcsSession> = {}): StrengthIcsSession {
  return { sessionId: "s1", day: "2026-12-08", label: "A", programTitle: "Siła zimą", prescriptions: [rx()], ...over };
}
const labels = { summary: (label: string, n: number) => `Siłownia: Trening ${label} · ${n} ćw.` };

describe("strengthExerciseLine", () => {
  it("formats the prescription and load like the athlete screen", () => {
    expect(strengthExerciseLine(rx())).toBe("Hip thrust — 3 × 8+8 · RIR 2 · 2011 · przerwa 150 s · 40 kg");
    expect(strengthExerciseLine(rx({ repsText: "", sets: null, rir: "", tempo: "", restText: "", loadText: "" }))).toBe("Hip thrust");
    expect(strengthExerciseLine(rx({ loadText: "bw", sets: 2, repsText: "12", rir: "", tempo: "", restText: "" }))).toBe("Hip thrust — 2 × 12 · masa ciała");
  });
});

describe("strengthSessionEvent", () => {
  it("all-day event with a stable uid, summary and one exercise per line", () => {
    const e = strengthSessionEvent(session({ prescriptions: [rx({ id: "b", position: 2, exercise: "Wiosłowanie", repsText: "10", rir: "", tempo: "", restText: "", loadText: "" }), rx(), rx({ id: "c", position: 3, exercise: " " })] }), labels);
    expect(e).toMatchObject({ uid: "strength-s1", date: "2026-12-08", summary: "Siłownia: Trening A · 2 ćw." });
    expect(e?.startTime).toBeUndefined();
    expect(e?.description?.split("\n")).toEqual(["Siła zimą", "Hip thrust — 3 × 8+8 · RIR 2 · 2011 · przerwa 150 s · 40 kg", "Wiosłowanie — 3 × 10"]);
  });
  it("skips undated, malformed dates, accessory blocks and empty sessions", () => {
    expect(strengthSessionEvent(session({ day: null }), labels)).toBeNull();
    expect(strengthSessionEvent(session({ day: "8.12.2026" }), labels)).toBeNull();
    expect(strengthSessionEvent(session({ label: "AKC" }), labels)).toBeNull();
    expect(strengthSessionEvent(session({ prescriptions: [] }), labels)).toBeNull();
    expect(strengthSessionEvent(session({ prescriptions: [rx({ exercise: "" })] }), labels)).toBeNull();
  });
  it("no program title → only the exercise lines", () => {
    expect(strengthSessionEvent(session({ programTitle: " " }), labels)?.description).toBe("Hip thrust — 3 × 8+8 · RIR 2 · 2011 · przerwa 150 s · 40 kg");
  });
});

describe("strengthRangeEvents", () => {
  it("keeps the range, orders by day and label, and escapes in the file", () => {
    const events = strengthRangeEvents(
      [
        session({ sessionId: "x", day: "2026-12-06" }),
        session({ sessionId: "b", day: "2026-12-10", label: "B" }),
        session({ sessionId: "a", day: "2026-12-10", label: "A", programTitle: "Plan; zima, 2026" }),
        session({ sessionId: "m", day: "2026-12-07" }),
        session({ sessionId: "n", day: null }),
        session({ sessionId: "z", day: "2026-12-14" }),
      ],
      { from: "2026-12-07", to: "2026-12-13" },
      labels,
    );
    expect(events.map((e) => e.uid)).toEqual(["strength-m", "strength-a", "strength-b"]);
    const ics = buildICalendar(events, { now: new Date("2026-12-05T10:00:00Z"), name: "Plan" });
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(3);
    expect(ics.replace(/\r?\n /g, "")).toContain(String.raw`Plan\; zima\, 2026`);
  });
});

import { describe, expect, it } from "vitest";
import { warsawLocalDate, warsawLocalTime } from "./activity-model";
import { mealTimeToIso } from "./eating-window";
import { copiedMealTime, eatenNowIso, mealRowTitle, mealTimeFieldState, usualMealTime } from "./meal-time";

const s = (minutes: number | null, meal_type = "breakfast") => ({ meal_type, at: "2026-12-01T06:00:00Z", minutes });

describe("usualMealTime (#2206)", () => {
  it("is the median of the user's own times for the type, rounded to 5 minutes", () => {
    const own = [s(7 * 60 + 12), s(7 * 60 + 31), s(9 * 60), s(18 * 60, "dinner")];
    expect(usualMealTime(own, "breakfast")).toBe("07:30");
    expect(usualMealTime([...own, s(7 * 60 + 40)], "breakfast")).toBe("07:35"); // (7:31 + 7:40) / 2
  });

  it('is "" with fewer than 3 usable samples: other types and unknown times do not count', () => {
    expect(usualMealTime([s(420), s(430)], "breakfast")).toBe("");
    expect(usualMealTime([s(420), s(430), s(null)], "breakfast")).toBe("");
    expect(usualMealTime([s(420), s(430), s(440, "lunch")], "breakfast")).toBe("");
    expect(usualMealTime([{ meal_type: "breakfast", at: "2026-12-01T06:00:00Z" }], "breakfast")).toBe("");
  });

  it("never jumps to the start of the day: 23:58 → 23:55, usually after midnight → no suggestion", () => {
    expect(usualMealTime([s(1437), s(1438), s(1439)], "breakfast")).toBe("23:55");
    expect(usualMealTime([s(1450), s(1460), s(1470)], "breakfast")).toBe("");
  });
});

describe("mealTimeFieldState (#2217, #2206)", () => {
  const day = "2026-12-16";
  const now = new Date("2026-12-16T12:05:00Z"); // 13:05 in Warsaw

  it("untouched today follows the clock, so a form open since the morning is not stale", () => {
    expect(mealTimeFieldState({ day, edited: null, usual: "07:30", now })).toEqual({ text: "13:05", source: "now" });
    expect(mealTimeFieldState({ day, edited: null, now: new Date("2026-12-16T18:40:00Z") }).text).toBe("19:40");
  });

  it("untouched on another day shows the usual time or nothing", () => {
    expect(mealTimeFieldState({ day: "2026-12-15", edited: null, usual: "07:30", now })).toEqual({ text: "07:30", source: "usual" });
    expect(mealTimeFieldState({ day: "2026-12-15", edited: null, usual: "", now })).toEqual({ text: "", source: "none" });
  });

  it("what the user set wins, also the empty 'Bez godziny'", () => {
    expect(mealTimeFieldState({ day, edited: "", usual: "07:30", now })).toEqual({ text: "", source: "edited" });
    expect(mealTimeFieldState({ day, edited: "8:10", now }).text).toBe("8:10");
  });

  it("today is the Warsaw day: just after local midnight the previous day gets no 'now'", () => {
    const afterMidnight = new Date("2026-12-16T23:10:00Z"); // 00:10 on 17.12
    expect(mealTimeFieldState({ day, edited: null, now: afterMidnight }).source).toBe("none");
    expect(mealTimeFieldState({ day: "2026-12-17", edited: null, now: afterMidnight }).text).toBe("00:10");
  });
});

describe("eatenNowIso (#2239)", () => {
  it("now for today (to the minute), null for any other day", () => {
    const now = new Date("2026-12-16T12:05:40Z");
    expect(eatenNowIso("2026-12-16", now)).toBe("2026-12-16T12:05:00.000Z");
    expect(eatenNowIso("2026-12-15", now)).toBeNull();
    expect(eatenNowIso("2026-12-17", now)).toBeNull();
  });
});

describe("copiedMealTime (#2208)", () => {
  it("keeps the Warsaw clock time, also over both DST changes", () => {
    expect(copiedMealTime("2026-12-15", "2026-12-16", "2026-12-15T06:30:00.000Z")).toBe("2026-12-16T06:30:00.000Z");
    expect(copiedMealTime("2026-03-28", "2026-03-29", "2026-03-28T06:30:00.000Z")).toBe("2026-03-29T05:30:00.000Z");
    expect(copiedMealTime("2026-10-24", "2026-10-26", "2026-10-24T05:30:00.000Z")).toBe("2026-10-26T06:30:00.000Z");
  });

  it("a meal after midnight stays after midnight of the target day", () => {
    // logged for 15.12, eaten 00:30 on 16.12 → copy for 20.12 eaten 00:30 on 21.12
    expect(copiedMealTime("2026-12-15", "2026-12-20", "2026-12-15T23:30:00.000Z")).toBe("2026-12-20T23:30:00.000Z");
  });

  it("no time, a broken time or one from an unrelated day → null", () => {
    expect(copiedMealTime("2026-12-15", "2026-12-16", null)).toBeNull();
    expect(copiedMealTime("2026-12-15", "2026-12-16", "nope")).toBeNull();
    expect(copiedMealTime("2026-12-15", "2026-12-16", "2026-12-10T06:30:00Z")).toBeNull();
  });
});

describe("mealRowTitle (#2203)", () => {
  it("puts the time first only when it falls on the meal's day", () => {
    expect(mealRowTitle({ day: "2026-12-16", name: "Owsianka", eaten_at: "2026-12-16T06:30:00Z" })).toBe("07:30 · Owsianka");
    expect(mealRowTitle({ day: "2026-12-16", name: "Owsianka", eaten_at: null })).toBe("Owsianka");
    expect(mealRowTitle({ day: "2026-12-15", name: "Owsianka", eaten_at: "2026-12-16T00:30:00Z" })).toBe("Owsianka");
  });
});

describe("a time never moves a meal to another day", () => {
  it("every quarter of an hour stays on its Warsaw day, on normal and DST days", () => {
    for (const day of ["2026-03-29", "2026-07-01", "2026-10-25", "2026-12-31"]) {
      for (let m = 0; m < 1440; m += 15) {
        const text = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
        const iso = mealTimeToIso(day, text)!;
        expect(warsawLocalDate(iso)).toBe(day);
        // 02:xx does not exist on the spring change day; everything else reads back as typed.
        if (!(day === "2026-03-29" && text.startsWith("02"))) expect(warsawLocalTime(iso)).toBe(text);
      }
    }
  });
});

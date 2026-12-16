import { describe, expect, it } from "vitest";
import { warsawLocalTime } from "./activity-model";
import { mealTimeOnDay } from "./meal-time-copy";

describe("mealTimeOnDay (#2208)", () => {
  it("keeps the Warsaw clock time on the target day", () => {
    // 07:30 in Warsaw on 15 Dec (winter, UTC+1) → 07:30 on 16 Dec
    expect(mealTimeOnDay("2026-12-15T06:30:00.000Z", "2026-12-16")).toBe("2026-12-16T06:30:00.000Z");
  });

  it("across a daylight-saving change the wall-clock time stays, the instant moves by an hour", () => {
    // 07:30 CEST on 24 Oct (UTC+2) → 07:30 CET on 26 Oct (UTC+1)
    const out = mealTimeOnDay("2026-10-24T05:30:00.000Z", "2026-10-26");
    expect(out).toBe("2026-10-26T06:30:00.000Z");
    expect(warsawLocalTime(out!)).toBe("07:30");
    // and back into summer time: 08:15 CET on 28 Mar → 08:15 CEST on 29 Mar
    expect(mealTimeOnDay("2026-03-28T07:15:00.000Z", "2026-03-29")).toBe("2026-03-29T06:15:00.000Z");
  });

  it("no time or a bad time → null (the copy stays without a time)", () => {
    expect(mealTimeOnDay(null, "2026-12-16")).toBeNull();
    expect(mealTimeOnDay(undefined, "2026-12-16")).toBeNull();
    expect(mealTimeOnDay("nope", "2026-12-16")).toBeNull();
  });

  it("an evening time on today is kept even if it is later than now (a habit, not a future meal)", () => {
    expect(mealTimeOnDay("2026-12-15T19:45:00.000Z", "2026-12-16")).toBe("2026-12-16T19:45:00.000Z");
  });
});

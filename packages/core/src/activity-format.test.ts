import { describe, expect, it } from "vitest";
import { activityRate, dateParts, dayDotMonth, formatDecimal, formatKm, parseDecimal, parseManualDuration, parseWholeNumber } from "./activity-format";

describe("activity-format", () => {
  it("liczby z przecinkiem", () => {
    expect(formatKm(10523)).toBe("10,52");
    expect(formatKm(999.5, 1)).toBe("1,0");
    expect(formatDecimal(2.25, 1)).toBe("2,3");
    expect(formatDecimal(-0.01, 1)).toBe("0,0");
    expect(formatDecimal(Number.NaN)).toBe("–");
  });

  it("parsowanie wpisu", () => {
    expect(parseDecimal("12,5")).toBe(12.5);
    expect(parseDecimal(" 10 ")).toBe(10);
    expect(parseDecimal("1.25")).toBe(1.25);
    expect(parseDecimal("")).toBeNull();
    expect(parseDecimal("abc")).toBeNull();
    expect(parseDecimal("-3")).toBeNull();
  });

  it("części daty dnia", () => {
    expect(dateParts("2026-11-02")).toEqual({ year: 2026, month: 11, day: 2, weekday: 1 });
    expect(dateParts("2026-11-08")!.weekday).toBe(0);
    expect(dateParts("2.11.2026")).toBeNull();
  });
});

describe("parseDecimal — jedna implementacja (#596)", () => {
  it("activity-format re-eksportuje tę samą funkcję co calculators", async () => {
    const calc = await import("./calculators");
    expect(parseDecimal).toBe(calc.parseDecimal);
  });
  it("przecinek i kropka, puste i śmieci → null, minus odrzucony", () => {
    expect(parseDecimal("21,1")).toBe(21.1);
    expect(parseDecimal("21.1")).toBe(21.1);
    expect(parseDecimal("")).toBeNull();
    expect(parseDecimal("1e3")).toBeNull();
    expect(parseDecimal("-1")).toBeNull();
  });
});

describe("parseManualDuration (#879)", () => {
  it("liczba bez dwukropka to minuty", () => {
    expect(parseManualDuration("30")).toEqual({ seconds: 1800 });
    expect(parseManualDuration("30,5")).toEqual({ seconds: 1830 });
    expect(parseManualDuration("45")).toEqual({ seconds: 2700 });
  });
  it("mm:ss i gg:mm:ss", () => {
    expect(parseManualDuration("52:30")).toEqual({ seconds: 3150 });
    expect(parseManualDuration("1:05:00")).toEqual({ seconds: 3900 });
  });
  it("sekundy lub minuty ≥ 60 to błąd", () => {
    expect(parseManualDuration("52:75")).toEqual({ error: "invalid" });
    expect(parseManualDuration("4:75")).toEqual({ error: "invalid" });
    expect(parseManualDuration("1:99:99")).toEqual({ error: "invalid" });
    expect(parseManualDuration("abc")).toEqual({ error: "invalid" });
    expect(parseManualDuration("")).toEqual({ error: "invalid" });
  });
  it("powyżej 48 h to błąd „za długo”", () => {
    expect(parseManualDuration("48:00:00")).toEqual({ seconds: 172800 });
    expect(parseManualDuration("49:00:00")).toEqual({ error: "tooLong" });
    expect(parseManualDuration("5000")).toEqual({ error: "tooLong" });
  });
});

describe("dayDotMonth", () => {
  it("formats D.MM without a leading zero on the day", () => {
    expect(dayDotMonth("2026-11-02")).toBe("2.11");
    expect(dayDotMonth("2026-01-31")).toBe("31.01");
  });
  it("returns malformed input unchanged", () => {
    expect(dayDotMonth("nie-data")).toBe("nie-data");
  });
});

describe("parseWholeNumber", () => {
  it("accepts plain whole numbers", () => {
    expect(parseWholeNumber("150")).toBe(150);
    expect(parseWholeNumber(" 8 ")).toBe(8);
    expect(parseWholeNumber("007")).toBe(7);
  });
  it("rejects exponent, hex, decimals, signs and empty", () => {
    for (const bad of ["1e2", "0x50", "8.5", "8,5", "-5", "+5", "1000", "", "  ", "abc"]) {
      expect(parseWholeNumber(bad), bad).toBeNull();
    }
  });
});

describe("activityRate", () => {
  it("runs show pace, rides speed, swims time per 100 m", () => {
    expect(activityRate("run", 3000, 10000)).toEqual({ kind: "pace", text: "5:00" });
    expect(activityRate("ride", 3600, 24300)).toEqual({ kind: "speed", text: "24,3" });
    expect(activityRate("swim", 1200, 1000)).toEqual({ kind: "pace100", text: "2:00" });
  });
  it("is null without time or distance", () => {
    expect(activityRate("ride", null, 100)).toBeNull();
    expect(activityRate("run", 100, 0)).toBeNull();
  });
});

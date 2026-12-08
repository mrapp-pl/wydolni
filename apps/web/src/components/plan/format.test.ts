import { describe, expect, it } from "vitest";
import {
  dayButtonLabel,
  dayLabel,
  dayMonth,
  durationLabel,
  minutesShort,
  monthTitle,
  parseDecimal,
  parseIntOrNull,
  parseTime,
  shortDate,
  totalMinutes,
  weekDayTone,
  unitPaceText,
  weekdayLong,
  weekdayShort,
} from "./format";

describe("etykiety dat planu", () => {
  it("dayMonth, shortDate i monthTitle", () => {
    expect(dayMonth("2026-11-02")).toBe("2 listopada");
    expect(shortDate("2026-11-02")).toBe("2.11");
    expect(shortDate("2026-01-15")).toBe("15.01");
    expect(monthTitle("2026-11-02")).toMatch(/listopad 2026/i);
  });
  it("dzień tygodnia dla poniedziałku", () => {
    expect(weekdayShort("2026-11-02")).toMatch(/^pon/i);
    expect(weekdayLong("2026-11-02")).toMatch(/poniedziałek/i);
    expect(dayLabel("2026-11-02")).toContain("2 listopada");
  });
});

describe("czas planu", () => {
  it("totalMinutes zaokrągla do pełnych minut", () => {
    expect(totalMinutes(0)).toBe(0);
    expect(totalMinutes(32 * 60)).toBe(32);
    expect(totalMinutes(96 * 60)).toBe(96);
    expect(totalMinutes(32 * 60 + 40)).toBe(33);
  });
  it("durationLabel nie daje „60 min” ani pustych części", () => {
    expect(durationLabel(32 * 60)).toMatch(/32/);
    expect(durationLabel(60 * 60)).toMatch(/1/);
    expect(durationLabel(60 * 60)).not.toMatch(/min/);
    const label = durationLabel(96 * 60);
    expect(label).toMatch(/1/);
    expect(label).toMatch(/36/);
  });
  it("durationLabel i minutesShort dla zera", () => {
    expect(durationLabel(0)).toBe("");
    expect(minutesShort(32 * 60)).toBe("32′");
  });
});

describe("parseDecimal", () => {
  it("przecinek i kropka, bez minusa i śmieci", () => {
    expect(parseDecimal("12,5")).toBe(12.5);
    expect(parseDecimal(" 12.5 ")).toBe(12.5);
    expect(parseDecimal("10")).toBe(10);
    expect(parseDecimal("")).toBeNull();
    expect(parseDecimal("-1")).toBeNull();
    expect(parseDecimal("1,2,3")).toBeNull();
    expect(parseDecimal("abc")).toBeNull();
  });
});

describe("parseIntOrNull", () => {
  it("tylko całe liczby nieujemne", () => {
    expect(parseIntOrNull(" 42 ")).toBe(42);
    expect(parseIntOrNull("0")).toBe(0);
    expect(parseIntOrNull("4,2")).toBeNull();
    expect(parseIntOrNull("-3")).toBeNull();
    expect(parseIntOrNull("")).toBeNull();
  });
});

describe("parseTime", () => {
  it("wymaga dwukropka, żeby „40” nie znaczyło 40 s", () => {
    expect(parseTime("40")).toBeNull();
    expect(parseTime("40:00")).toBe(2400);
    expect(parseTime("1:30:00")).toBe(5400);
    expect(parseTime(" 4:05 ")).toBe(245);
  });
  it("zero i śmieci → null", () => {
    expect(parseTime("0:00")).toBeNull();
    expect(parseTime("a:b")).toBeNull();
  });
});

describe("unitPaceText", () => {
  it("null bez kodu, bez T10K albo dla nieznanej jednostki", () => {
    expect(unitPaceText(null, 240)).toBeNull();
    expect(unitPaceText(undefined, 240)).toBeNull();
    expect(unitPaceText("ZZZ-NIE-MA", 240)).toBeNull();
    expect(unitPaceText("Q", null)).toBeNull();
  });
});

describe("weekDayTone", () => {
  it("dzisiejszy, niezaznaczony dzień ma akcent", () => {
    expect(weekDayTone(true, false, "text-ink")).toBe("text-accent");
  });
  it("zaznaczony dzisiejszy dzień nie używa akcentu (kontrast na tle zaznaczenia)", () => {
    expect(weekDayTone(true, true, "text-muted")).toBe("text-muted");
  });
  it("inne dni zachowują kolor bazowy", () => {
    expect(weekDayTone(false, false, "text-ink")).toBe("text-ink");
    expect(weekDayTone(false, true, "text-muted")).toBe("text-muted");
  });
});

describe("dayButtonLabel (WCAG 2.5.3 Label in Name)", () => {
  const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

  it("starts with the text visible on a phone for a rest day", () => {
    const label = dayButtonLabel({ date: "2026-12-07", rows: [], rest: "Wolne", extras: [] });
    expect(label.startsWith("pon 7 Wolne")).toBe(true);
    expect(label).toContain("poniedziałek 7 grudnia");
  });

  it("keeps the visible badge and amount in order, then the long details", () => {
    const label = dayButtonLabel({
      date: "2026-12-09",
      rows: [{ code: "E", amount: "8", detail: "E 8 km, zaplanowane" }],
      rest: "Wolne",
      extras: ["wykonano 8 km"],
    });
    expect(norm(label).startsWith(norm("śr 9 E 8"))).toBe(true);
    expect(label).toContain("E 8 km, zaplanowane");
    expect(label.endsWith("wykonano 8 km")).toBe(true);
  });
});

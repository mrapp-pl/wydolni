import { describe, expect, it } from "vitest";
import { formatPolishDate, isIsoDate, warsawDate } from "./date";

describe("warsawDate", () => {
  it("liczy dzień w Europe/Warsaw, nie w UTC", () => {
    // 23:30 UTC 30 czerwca = 01:30 1 lipca w Warszawie (CEST).
    expect(warsawDate(new Date("2026-06-30T23:30:00Z"))).toBe("2026-07-01");
    // 23:30 UTC 30 listopada = 00:30 1 grudnia (CET).
    expect(warsawDate(new Date("2026-11-30T23:30:00Z"))).toBe("2026-12-01");
  });
});

describe("formatPolishDate", () => {
  it("formatuje pełną polską datę", () => {
    expect(formatPolishDate("2026-11-02")).toBe("2 listopada 2026");
  });
  it("niepoprawny napis zwraca bez zmian", () => {
    expect(formatPolishDate("jutro")).toBe("jutro");
  });
  it("isIsoDate odrzuca daty spoza kalendarza", () => {
    expect(isIsoDate("2026-02-30")).toBe(false);
  });
});

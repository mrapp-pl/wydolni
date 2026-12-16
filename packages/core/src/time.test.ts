import { describe, expect, it } from "vitest";
import { formatDuration, formatDurationWords, formatPace, formatSignedDuration, paceFrom, parseDuration, approxDuration, formatHoursMinutes } from "./time";

describe("parseDuration validation", () => {
  it("rejects minutes or seconds of 60 and above after the leading part", () => {
    expect(parseDuration("1:90:00")).toBeNull();
    expect(parseDuration("1:75")).toBeNull();
    expect(parseDuration("1:00:60")).toBeNull();
  });
  it("rejects totals above the cap", () => {
    expect(parseDuration("101:00:00")).toBeNull();
    expect(parseDuration("99999999999999999999")).toBeNull();
    expect(parseDuration("100:00:00")).toBe(360000);
  });
});

describe("parseDuration", () => {
  it("czyta mm:ss i h:mm:ss", () => {
    expect(parseDuration("38:42")).toBe(2322);
    expect(parseDuration("1:29:21")).toBe(5361);
    expect(parseDuration("45")).toBe(45);
    expect(parseDuration("0:05")).toBe(5);
    expect(parseDuration("90:00")).toBe(5400);
  });

  it("odrzuca śmieci", () => {
    expect(parseDuration("")).toBeNull();
    expect(parseDuration("3:xx")).toBeNull();
    expect(parseDuration("1:2:3:4")).toBeNull();
  });
});

describe("formatPace", () => {
  it("nie zwraca 4:60 przy zaokrągleniu", () => {
    expect(formatPace(299.6)).toBe("5:00");
  });

  it("10K w 38:42 to 3:52/km", () => {
    expect(formatPace(paceFrom(2322, 10)!)).toBe("3:52");
  });

  it("niepoprawne tempo", () => {
    expect(formatPace(0)).toBe("--:--");
    expect(formatPace(Number.NaN)).toBe("--:--");
  });
});

describe("formatDuration", () => {
  it("formatuje godziny", () => {
    expect(formatDuration(5361)).toBe("1:29:21");
    expect(formatDuration(3599.6)).toBe("1:00:00");
  });
});

describe("approxDuration", () => {
  it("zaokrągla do 5 minut i rozbija na godziny", () => {
    expect(approxDuration(44 * 60 + 20)).toEqual({ hours: 0, minutes: 45 });
    expect(approxDuration(58 * 60)).toEqual({ hours: 1, minutes: 0 });
    expect(approxDuration(72 * 60 + 40)).toEqual({ hours: 1, minutes: 15 });
  });

  it("nigdy nie zwraca zera ani 60 minut", () => {
    expect(approxDuration(30)).toEqual({ hours: 0, minutes: 5 });
    expect(approxDuration(59.6 * 60)).toEqual({ hours: 1, minutes: 0 });
  });

  it("niepoprawne wejście", () => {
    expect(approxDuration(0)).toBeNull();
    expect(approxDuration(Number.NaN)).toBeNull();
    expect(approxDuration(600, 0)).toBeNull();
  });
});

describe("formatSignedDuration", () => {
  it("has no sign at zero, also after rounding", () => {
    expect(formatSignedDuration(0)).toBe("0:00");
    expect(formatSignedDuration(-0.3)).toBe("0:00");
    expect(formatSignedDuration(0.4)).toBe("0:00");
  });
  it("puts the sign before the time", () => {
    expect(formatSignedDuration(45)).toBe("+0:45");
    expect(formatSignedDuration(-70)).toBe("−1:10");
    expect(formatSignedDuration(3725)).toBe("+1:02:05");
  });
  it("rounds before it picks the sign and the digits", () => {
    expect(formatSignedDuration(44.6)).toBe("+0:45");
    expect(formatSignedDuration(-59.6)).toBe("−1:00");
  });
  it("returns the placeholder for non-finite input", () => {
    expect(formatSignedDuration(NaN)).toBe("--:--");
    expect(formatSignedDuration(Infinity)).toBe("--:--");
  });
});

describe("formatDurationWords", () => {
  it("formats whole minutes without seconds", () => {
    expect(formatDurationWords(60)).toBe("1 min");
    expect(formatDurationWords(0)).toBe("0 min");
  });
  it("adds seconds when present", () => {
    expect(formatDurationWords(90)).toBe("1 min 30 s");
  });
  it("carries rounded seconds into the minute (never 1 min 60 s)", () => {
    expect(formatDurationWords(119.6)).toBe("2 min");
    expect(formatDurationWords(59.6)).toBe("1 min");
  });
  it("clamps negatives and handles non-finite input", () => {
    expect(formatDurationWords(-3)).toBe("0 min");
    expect(formatDurationWords(Number.NaN)).toBe("--");
  });
});

describe("formatHoursMinutes", () => {
  it("splits whole minutes once, never 60 min", () => {
    expect(formatHoursMinutes(130)).toBe("2 h 10 min");
    expect(formatHoursMinutes(45)).toBe("45 min");
    expect(formatHoursMinutes(180)).toBe("3 h");
    expect(formatHoursMinutes(119.6)).toBe("2 h");
    expect(formatHoursMinutes(0)).toBe("0 min");
    expect(formatHoursMinutes(Number.NaN)).toBe("--");
  });
});

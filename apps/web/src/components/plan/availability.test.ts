import { describe, expect, it } from "vitest";
import { choiceToSessions, parseSessionsChoice } from "./availability";

describe("parseSessionsChoice", () => {
  it("przyjmuje tylko znane wartości", () => {
    expect(parseSessionsChoice("1")).toBe("1");
    expect(parseSessionsChoice("2")).toBe("2");
    expect(parseSessionsChoice("3")).toBe("3");
    expect(parseSessionsChoice("all")).toBe("all");
  });
  it("śmieci i brak wartości dają cały plan", () => {
    expect(parseSessionsChoice(null)).toBe("all");
    expect(parseSessionsChoice(undefined)).toBe("all");
    expect(parseSessionsChoice("7")).toBe("all");
    expect(parseSessionsChoice("")).toBe("all");
  });
});

describe("choiceToSessions", () => {
  it("zamienia wybór na liczbę treningów", () => {
    expect(choiceToSessions("all")).toBeNull();
    expect(choiceToSessions("2")).toBe(2);
  });
});

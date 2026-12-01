import { describe, expect, it } from "vitest";
import { outlineFromState, DEFAULT_OUTLINE_STATE } from "./outline-url";
import { outlineMessage, type OutlineMessageLabels } from "./outline-message";

const labels: OutlineMessageLabels = {
  header: "Trening 18:00",
  parts: { warmup: "Rozgrzewka", main: "Część główna", cooldown: "Schłodzenie" },
  mainText: "6 × 400 m",
  nextDay: "(+1 d)",
  summary: "Koniec o 19:00",
};

describe("outlineMessage (#1273)", () => {
  const tl = outlineFromState(DEFAULT_OUTLINE_STATE)!;

  it("składa nagłówek, po wierszu na część, podsumowanie i link", () => {
    const lines = outlineMessage(tl, labels, "https://wydolni.pl/narzedzia/konspekt-zajec?s=18:00").split("\n");
    expect(lines).toHaveLength(6);
    expect(lines[0]).toBe("Trening 18:00");
    expect(lines[1]).toBe("18:00–18:15 Rozgrzewka");
    expect(lines[2]).toBe(`${tl.rows[1]!.start}–${tl.rows[1]!.end} Część główna: 6 × 400 m`);
    expect(lines[3]).toMatch(/^\d\d:\d\d–\d\d:\d\d Schłodzenie$/);
    expect(lines[4]).toBe("Koniec o 19:00");
    expect(lines[5]).toContain("https://wydolni.pl");
  });

  it("bez linku nie dodaje pustego wiersza", () => {
    expect(outlineMessage(tl, labels).split("\n")).toHaveLength(5);
  });

  it("dopisuje „+1 d” po północy", () => {
    const late = outlineFromState({ ...DEFAULT_OUTLINE_STATE, startTime: "23:30" })!;
    expect(outlineMessage(late, labels)).toContain("(+1 d)");
  });
});

import { describe, expect, it } from "vitest";
import { plGuides } from "./pl-guides";

// #1098: tabela „Pierwsze 10 km — 8 tygodni” ma trzymać regułę aplikacji (WEEK_RULES.maxVolumeIncrease = 10 %)
// i zapowiedź z `longBody` (najdłuższy bieg rośnie o ok. kilometr).
const MAX_VOLUME_INCREASE = 0.1;

function weekKm(text: string): { long: number; total: number } {
  const long = Number(/^(\d+)\s*km/.exec(text)?.[1]);
  const shorts = /dwa krótsze biegi po (\d+)(?:–(\d+))? km/.exec(text);
  expect(Number.isFinite(long), text).toBe(true);
  expect(shorts, text).not.toBeNull();
  const short = Number(shorts![2] ?? shorts![1]);
  return { long, total: long + 2 * short };
}

describe("poradnik „Pierwsze 10 km” — układ 8 tygodni", () => {
  const g = plGuides.first10k;
  const weeks = [g.week1, g.week2, g.week3, g.week4, g.week5, g.week6, g.week7].map(weekKm);

  it("najdłuższy bieg rośnie najwyżej o 1 km tygodniowo", () => {
    for (let i = 1; i < weeks.length; i++) {
      expect(weeks[i]!.long - weeks[i - 1]!.long, `tydzień ${i + 1}`).toBeLessThanOrEqual(1);
    }
  });

  it("suma km rośnie najwyżej o 10 % tygodniowo", () => {
    for (let i = 1; i < weeks.length; i++) {
      const prev = weeks[i - 1]!.total;
      expect(weeks[i]!.total, `tydzień ${i + 1}`).toBeLessThanOrEqual(prev * (1 + MAX_VOLUME_INCREASE) + 1e-9);
    }
  });

  it("lead nie zakłada, że czytelnik przebiegł już 5 km (tydzień 1 ma 4 km)", () => {
    expect(g.lead).not.toMatch(/przebiegniesz już 5 km/);
    expect(weeks[0]!.long).toBeLessThanOrEqual(4);
  });
});

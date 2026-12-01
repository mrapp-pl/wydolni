import { describe, expect, it } from "vitest";
import { t, type MessageKey } from "./index";
import { pl } from "./pl";

// Opisy meta stron publicznych: wyszukiwarki ucinają powyżej ~160 znaków (#542).
const KEYS = [
  "calc.catalog.description",
  "calc.glossary.description",
  "calc.paceBand.description",
  "calc.groupSession.description",
  "calc.outline.description",
  "calc.paceGroups.description",
  "calc.runWalkDay.description",
  "calc.startCard.description",
  "calc.intervalTimes.description",
  "calc.routePacing.description",
  "calc.relay.description",
] as const;

describe("opisy meta stron", () => {
  it.each(KEYS)("%s ma od 60 do 160 znaków", (key) => {
    const text = t(key as MessageKey);
    expect(text.length).toBeGreaterThanOrEqual(60);
    expect(text.length).toBeLessThanOrEqual(160);
  });
});

// Zapadka: każdy klucz „description” w tłumaczeniach mieści się w 160 znakach (opisy meta), poza jawnymi wyjątkami.
const NOT_META: Record<string, string> = {
  "plan.runWalk.description": "tekst treningu w aplikacji (szablon z wstawką), nie meta strony",
};

function descriptions(node: unknown, path = ""): [string, string][] {
  if (typeof node === "string") return /(^|\.)description$/.test(path) ? [[path, node]] : [];
  if (!node || typeof node !== "object") return [];
  return Object.entries(node).flatMap(([k, v]) => descriptions(v, path ? `${path}.${k}` : k));
}

describe("wszystkie klucze description", () => {
  it("mieszczą się w 160 znakach (poza wyjątkami z uzasadnieniem)", () => {
    const tooLong = descriptions(pl)
      .filter(([k, v]) => !(k in NOT_META) && v.length > 160)
      .map(([k, v]) => `${k} (${v.length})`);
    expect(tooLong).toEqual([]);
  });
});

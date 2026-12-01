import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Pola zgody (RODO) muszą mieć cel dotyku ≥ 44 px na telefonie — etykieta z min-h-10 / pointer-coarse:min-h-11.
const FILES = ["legal/ConsentGate.tsx", "assistant/CoachScreen.tsx"];

describe("pola zgody — cel dotyku", () => {
  it.each(FILES)("%s: etykieta pola wyboru ma pointer-coarse:min-h-11", (file) => {
    const text = readFileSync(join(__dirname, file), "utf8");
    const labels = text.match(/<label[^>]*>\s*(?:<input[^>]*type="checkbox")/g) ?? [];
    expect(labels.length).toBeGreaterThan(0);
    for (const label of labels) expect(label).toContain("pointer-coarse:min-h-11");
  });
});

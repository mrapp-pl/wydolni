import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fontSize } from "@wydolni/ui-tokens";
import { sources } from "@/test/sources";
import { describe, expect, it } from "vitest";

// WCAG 1.4.4 / czytelność na telefonie: najmniejszy token to 12 px, a w klasach Tailwinda nie wolno
// wpisywać mniejszych rozmiarów „na sztywno” (text-[10px] itp.).
const SRC = join(__dirname, "..");

describe("minimalny rozmiar tekstu", () => {
  it("token xs (etykiety kafli, osie, siatka tygodnia) ma co najmniej 12 px", () => {
    expect(fontSize.xs).toBeGreaterThanOrEqual(12);
  });

  it("żadna klasa text-[…px/rem] nie schodzi poniżej 12 px", () => {
    const offenders = sources(SRC).flatMap((file) => {
      const text = readFileSync(file, "utf8");
      return [...text.matchAll(/text-\[(\d+(?:\.\d+)?)(px|rem)\]/g)]
        .filter((m) => Number(m[1]) * (m[2] === "rem" ? 16 : 1) < 12)
        .map((m) => `${file.slice(SRC.length)}: ${m[0]}`);
    });
    expect(offenders).toEqual([]);
  });
});

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sources } from "@/test/sources";
import { describe, expect, it } from "vitest";

// Telefon (360 px): pole wyboru obok wieloliniowej etykiety (klasa `mt-…` = wyrównanie do pierwszej linii)
// w kontenerze flex bez `shrink-0` zwęża się do kilkunastu pikseli i trudno w nie trafić.
const SRC = join(__dirname, "..");

describe("pola wyboru obok etykiet", () => {
  it("checkbox/radio z marginesem górnym ma shrink-0", () => {
    const offenders = sources(SRC, { tsxOnly: true }).flatMap((file) => {
      const text = readFileSync(file, "utf8");
      return [...text.matchAll(/<input\b[^>]*type="(?:checkbox|radio)"[^>]*>/g)]
        .map((m) => m[0])
        .filter((tag) => /className="[^"]*\bmt-/.test(tag) && !/\bshrink-0\b/.test(tag))
        .map((tag) => `${file.slice(SRC.length)}: ${tag.slice(0, 80)}`);
    });
    expect(offenders).toEqual([]);
  });
});

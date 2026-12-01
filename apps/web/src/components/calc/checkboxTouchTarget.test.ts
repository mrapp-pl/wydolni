import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Cel dotyku: każde pole wyboru w narzędziach kalkulatorów leży w etykiecie z min-h-10 / pointer-coarse:min-h-11 (44 px na telefonie).
describe("pola wyboru w kalkulatorach", () => {
  it("każde ma etykietę o wysokości co najmniej 44 px na ekranie dotykowym", () => {
    const offenders = readdirSync(__dirname)
      .filter((name) => /\.tsx$/.test(name) && !/\.test\./.test(name))
      .flatMap((name) => {
        const text = readFileSync(join(__dirname, name), "utf8");
        const boxes = (text.match(/type="checkbox"/g) ?? []).length;
        const sized = (text.match(/pointer-coarse:min-h-11/g) ?? []).length;
        return sized < boxes ? [`${name}: ${boxes} pól, ${sized} etykiet z pointer-coarse:min-h-11`] : [];
      });
    expect(offenders).toEqual([]);
  });
});

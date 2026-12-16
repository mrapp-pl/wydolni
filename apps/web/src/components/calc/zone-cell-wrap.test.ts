import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// QA matrix run (#926): at 320 px "THM Tempo półmaratonu" in a no-wrap cell pushed the pace column out of the
// table's scroll box, so the visible value read "6:26–7:2". Zone cells keep the code on one line and let the name wrap.
describe("zone cells in calculator tables", () => {
  it("do not force the zone name onto one line", () => {
    const offenders = readdirSync(__dirname)
      .filter((f) => f.endsWith(".tsx") && !f.includes(".test."))
      // a no-wrap zone cell that also holds the zone's name (a short "Strefa 1" label alone is fine)
      .filter((f) => /key="z" className="[^"]*whitespace-nowrap[^"]*">\s*<span[^>]*>[^<]*<\/span>\s*<span className="[^"]*text-muted/.test(readFileSync(join(__dirname, f), "utf8")));
    expect(offenders).toEqual([]);
  });
});

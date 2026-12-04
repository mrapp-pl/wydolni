import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const DIR = __dirname;
const PAGES = readdirSync(DIR)
  .filter((d) => !d.startsWith("[") && statSync(join(DIR, d)).isDirectory())
  .map((d) => ({ d, src: readFileSync(join(DIR, d, "page.tsx"), "utf8") }));

describe("static plan pages", () => {
  it("found the three static plan pages", () => {
    expect(PAGES.map((p) => p.d).sort()).toEqual(["marszobieg-z-wozkiem", "od-zera-do-5-km", "powrot-po-przerwie"]);
  });

  it.each(PAGES)("$d uses ArticleLayout with the Plany hub and one shared breadcrumb source", ({ src }) => {
    expect(src).toContain("<ArticleLayout");
    expect(src).toContain("hub={HUB}");
    expect(src).toContain("articleCrumbs(");
    expect(src).not.toContain("<PageHeader");
  });
});

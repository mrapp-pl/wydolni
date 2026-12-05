import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const pub = resolve(__dirname, "../../app/(public)");
const guides = readdirSync(join(pub, "poradniki")).filter((d) => statSync(join(pub, "poradniki", d)).isDirectory());

// Decision 74: hubs (/poradniki, /slownik, ...) are for choosing and carry no FreeNote;
// /starty is dropped in the PR that moves it to the hub header (#1115).
describe("FreeNote na stronach wejściowych z wyszukiwarki (#1155)", () => {
  const pages = ["starty/page.tsx", ...guides.map((g) => `poradniki/${g}/page.tsx`)];

  it("jest co najmniej jeden poradnik", () => {
    expect(guides.length).toBeGreaterThan(5);
  });

  for (const p of pages) {
    it(`${p} renderuje FreeNote`, () => {
      // ArticleLayout renders <FreeNote /> itself (guides use it).
      expect(readFileSync(join(pub, p), "utf8")).toMatch(/<FreeNote \/>|<ArticleLayout\b/);
    });
  }
});

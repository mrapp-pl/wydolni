import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Samotny link w akapicie SEO musi mieć wysokość celu dotyku (nie ~18 px linii tekstu).
describe("narzędzia — linki między narzędziami", () => {
  it.each(["czasy-odcinkow", "konspekt-zajec", "metronom-biegowy"])("%s: link w sekcji SEO ma min-h-10/11", (dir) => {
    const src = readFileSync(new URL(`./${dir}/page.tsx`, import.meta.url), "utf8");
    expect(src).toMatch(/<Link href="\/(?:narzedzia|kalkulatory|slownik)(?:\/[a-z-]+)?" className="inline-flex min-h-10 items-center [^"]*pointer-coarse:min-h-11"/);
  });
});

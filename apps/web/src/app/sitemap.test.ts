import { describe, expect, it } from "vitest";
import sitemap from "./sitemap";

describe("sitemap: lastmod", () => {
  const entries = sitemap();

  it("strony statyczne bez własnej daty nie mają lastModified", () => {
    for (const path of ["/kalkulatory", "/tempo", "/tabela-przeliczen-wynikow", "/katalog"]) {
      const e = entries.find((x) => x.url.endsWith(path));
      expect(e, path).toBeDefined();
      expect(e?.lastModified, path).toBeUndefined();
    }
  });

  it("nie ma jednej wspólnej daty na wszystkich adresach", () => {
    const dates = entries.map((e) => e.lastModified).filter(Boolean);
    expect(dates.length).toBeLessThan(entries.length / 2);
  });
});

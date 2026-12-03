import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { UpdatedOn } from "./UpdatedOn";

describe("UpdatedOn", () => {
  it("shows a Polish long date with a machine-readable datetime", () => {
    const html = renderToStaticMarkup(<UpdatedOn date="2026-11-30" />);
    expect(html).toContain("Zaktualizowano:");
    expect(html).toContain('<time dateTime="2026-11-30">30 listopada 2026</time>');
  });

  it("is rendered by every guide page from its MODIFIED constant (same date as in JSON-LD)", () => {
    const root = join(__dirname, "../../app/(public)/poradniki");
    let checked = 0;
    for (const slug of readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory())) {
      const src = readFileSync(join(root, slug.name, "page.tsx"), "utf8");
      // ArticleLayout renders <UpdatedOn date={modified} /> itself.
      expect(src, slug.name).toMatch(/<UpdatedOn date=\{MODIFIED\} \/>|<ArticleLayout[\s\S]*?modified=\{MODIFIED\}/);
      expect(src, slug.name).toMatch(/dateModified:\s*MODIFIED/);
      checked++;
    }
    expect(checked).toBeGreaterThanOrEqual(20);
  });
});

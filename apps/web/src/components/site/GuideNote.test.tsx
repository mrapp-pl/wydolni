import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GuideNote } from "./GuideNote";

describe("GuideNote", () => {
  it("renders a note with the control radius token", () => {
    const html = renderToStaticMarkup(<GuideNote>Uwaga</GuideNote>);
    expect(html).toContain('role="note"');
    expect(html).toContain("rounded-control");
    expect(html).not.toContain("rounded-md");
    expect(html).toContain("Uwaga");
  });

  it("is used instead of hand-copied notes in guide and plan pages", () => {
    const root = join(__dirname, "../../app/(public)");
    for (const dir of ["poradniki", "plany"]) {
      for (const slug of readdirSync(join(root, dir))) {
        let src = "";
        try {
          src = readFileSync(join(root, dir, slug, "page.tsx"), "utf8");
        } catch {
          continue;
        }
        expect(src, `${dir}/${slug}`).not.toContain('<p role="note"');
      }
    }
  });
});

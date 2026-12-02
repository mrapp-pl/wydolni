import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { contentSourcePath, editOnGithubUrl } from "./content-source";

const repoRoot = resolve(__dirname, "../../../..");
const guidesDir = join(repoRoot, "apps/web/src/app/(public)/poradniki");
const guideSlugs = readdirSync(guidesDir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);

describe("contentSourcePath", () => {
  it("maps every guide to an existing file that holds its texts", () => {
    expect(guideSlugs.length).toBeGreaterThan(10);
    for (const slug of guideSlugs) {
      const file = contentSourcePath(`/poradniki/${slug}`);
      expect(file, slug).not.toBeNull();
      expect(existsSync(join(repoRoot, file!)), `${slug} → ${file}`).toBe(true);
      const page = readFileSync(join(guidesDir, slug, "page.tsx"), "utf8");
      if (page.includes('t("recovery.')) expect(file).toContain("pl-recovery.ts");
      else if (page.includes('t("trailGuide.')) expect(file).toContain("pl-trailguide.ts");
      else expect(file, slug).toContain("pl-guides.ts");
    }
  });

  it("maps the glossary and its terms to glossary.ts, and unmapped sections to null", () => {
    expect(contentSourcePath("/slownik")).toBe("packages/core/src/glossary.ts");
    expect(contentSourcePath("/slownik/negative-split/")).toBe("packages/core/src/glossary.ts");
    for (const p of ["/", "/kalkulatory/tempo", "/poradniki/a/b", "/blog/x", "/plany/od-zera-do-5-km"]) expect(contentSourcePath(p), p).toBeNull();
    expect(existsSync(join(repoRoot, contentSourcePath("/slownik")!))).toBe(true);
  });

  it("builds a GitHub edit URL only for the team repository", () => {
    expect(editOnGithubUrl("/slownik")).toBe("https://github.com/mrapp-pl/wydolni/edit/main/packages/core/src/glossary.ts");
    expect(editOnGithubUrl("/regulamin")).toBeNull();
  });
});

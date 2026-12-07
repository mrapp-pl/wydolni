import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SectionTitle } from "./SectionTitle";

describe("SectionTitle", () => {
  it("is a bare h2 in the md size by default", () => {
    const html = renderToStaticMarkup(<SectionTitle>Tydzień</SectionTitle>);
    expect(html).toBe('<h2 class="text-md font-semibold text-ink">Tydzień</h2>');
  });
  it("supports the lg size and an id for aria-labelledby", () => {
    const html = renderToStaticMarkup(<SectionTitle size="lg" id="x">A</SectionTitle>);
    expect(html).toContain('id="x"');
    expect(html).toContain("text-lg");
  });
  it("puts a note under the title and an action beside it", () => {
    const html = renderToStaticMarkup(
      <SectionTitle note="Opis" action={<button type="button">Edytuj</button>}>
        Cel
      </SectionTitle>,
    );
    expect(html).toContain("justify-between");
    expect(html).toContain('<p class="text-sm text-muted">Opis</p>');
    expect(html.indexOf("<h2")).toBeLessThan(html.indexOf("Opis"));
    expect(html.indexOf("Opis")).toBeLessThan(html.indexOf("Edytuj"));
  });
  it("is the single implementation behind the plan and nutrition UI kits", async () => {
    expect((await import("@/components/plan/ui")).SectionTitle).toBe(SectionTitle);
    expect((await import("@/components/nutrition/ui")).SectionTitle).toBe(SectionTitle);
  });
});

const PANEL_DIRS = ["journal", "plan", "settings", "goals", "dashboard", "nutrition"].map((d) => join(__dirname, "..", d));

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
}

describe("panel card headings", () => {
  it("use SectionTitle, not a hand-written h2 with the heading classes", () => {
    const offenders = PANEL_DIRS.flatMap(sourceFiles)
      .filter((f) => /<h2[^>]*className="text-(?:md|lg) font-semibold text-ink"/.test(readFileSync(f, "utf8")))
      .map((f) => relative(join(__dirname, ".."), f));
    // Known exceptions keep their own markup: week headers (custom row), the live plan heading and a focus-managed form heading.
    expect(offenders.sort()).toEqual(["journal/JournalScreen.tsx", "journal/ManualForm.tsx", "plan/PlanView.tsx"].filter((f) => offenders.includes(f)));
  });
});

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SEARCH_INPUT_CLASS } from "./layout";

const FILES = ["calc/CalcSearch.tsx", "site/SiteSearch.tsx", "site/NotFoundSearch.tsx", "site/GlossaryList.tsx", "ui/SearchField.tsx"];

describe("search inputs share one class", () => {
  it("uses the control radius, a visible focus style and 44 px height", () => {
    expect(SEARCH_INPUT_CLASS).toMatch(/rounded-control/);
    expect(SEARCH_INPUT_CLASS).toMatch(/min-h-11/);
    expect(SEARCH_INPUT_CLASS).toMatch(/focus-visible:border-accent/);
  });

  it.each(FILES)("%s uses SEARCH_INPUT_CLASS instead of a hand-rolled input", (file) => {
    const src = readFileSync(join(__dirname, "..", file), "utf8");
    expect(src).toContain("SEARCH_INPUT_CLASS");
    expect(src).not.toMatch(/type="search"[\s\S]{0,300}className="min-h-11/);
  });
});

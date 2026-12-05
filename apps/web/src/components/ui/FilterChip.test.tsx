import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FilterChip } from "./FilterChip";

describe("FilterChip", () => {
  it("is a 44 px pill button exposing the pressed state", () => {
    const on = renderToStaticMarkup(<FilterChip pressed>10 km</FilterChip>);
    const off = renderToStaticMarkup(<FilterChip pressed={false}>5 km</FilterChip>);
    expect(on).toContain('aria-pressed="true"');
    expect(off).toContain('aria-pressed="false"');
    for (const html of [on, off]) {
      expect(html).toContain('type="button"');
      expect(html).toContain("min-h-11");
      expect(html).toContain("rounded-pill");
    }
  });

  it("makes selected and unselected look different (fill vs outline)", () => {
    expect(renderToStaticMarkup(<FilterChip pressed>x</FilterChip>)).toContain("bg-ink");
    expect(renderToStaticMarkup(<FilterChip pressed={false}>x</FilterChip>)).not.toContain("bg-ink");
  });

  it("passes through onClick-less props such as aria-label", () => {
    expect(renderToStaticMarkup(<FilterChip pressed={false} aria-label="Dystans">x</FilterChip>)).toContain('aria-label="Dystans"');
  });
});

describe("rounded-full guard", () => {
  const root = join(__dirname, "..");
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (p.endsWith(".tsx") && !p.endsWith(".test.tsx")) files.push(p);
    }
  };
  walk(root);

  it("uses the rounded-pill token; rounded-full is only for dots (size-N)", () => {
    const bad = files.filter((f) =>
      readFileSync(f, "utf8")
        .split("\n")
        .some((line) => line.includes("rounded-full") && !/\bsize-\d/.test(line)),
    );
    expect(bad.map((f) => f.replace(root, ""))).toEqual([]);
  });
});

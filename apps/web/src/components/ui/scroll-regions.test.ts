import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sources } from "@/test/sources";

// Przewijana w poziomie tabela musi mieć fokus i nazwę (ScrollRegion), inaczej klawiatura jej nie przewinie.
describe("przewijane tabele", () => {
  it.each(["components/journal/ActivityDetail.tsx", "app/(public)/tabela-tempa/[dystans]/page.tsx"])("%s używa ScrollRegion", (file) => {
    const src = readFileSync(new URL(`../../${file}`, import.meta.url), "utf8");
    expect(src).toContain("<ScrollRegion");
  });

  it("no screen puts a table in a plain scrolling div", () => {
    const plain = sources(new URL("../../", import.meta.url).pathname, { tsxOnly: true })
      .filter((file) => /<div className="[^"]*overflow-x-auto[^"]*">\s*<table/.test(readFileSync(file, "utf8")))
      .map((file) => file.replace(/^.*\/src\//, ""));
    expect(plain).toEqual([]);
  });
});

// A table inside a labelled scroll region still needs its own accessible name (screen readers announce the table, not the region).
describe("tabele w przewijanych regionach", () => {
  it("each table directly inside a ScrollRegion has a caption or an aria label", () => {
    const missing: string[] = [];
    for (const file of sources(new URL("../../", import.meta.url).pathname, { tsxOnly: true })) {
      const src = readFileSync(file, "utf8");
      for (const region of src.matchAll(/<ScrollRegion\b[\s\S]*?<\/ScrollRegion>/g)) {
        for (const table of region[0].matchAll(/<table\b[^>]*>([\s\S]*?)(?=<thead|<tbody|<tr)/g)) {
          const head = table[0];
          if (!/<caption\b/.test(head) && !/aria-label(ledby)?=/.test(head)) missing.push(file.replace(/^.*\/src\//, ""));
        }
      }
    }
    expect(missing).toEqual([]);
  });
});

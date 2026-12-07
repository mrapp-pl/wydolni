import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Strona kalkulatora ma jedno <h1> (w page.tsx); komponent w src/components/calc może więc zaczynać od <h2>
// i nie przeskakiwać poziomów (WCAG 1.3.1, axe: heading-order). Pilnujemy kolejności w źródle każdego pliku.
const DIR = join(process.cwd(), "src/components/calc");
const FILES = readdirSync(DIR).filter((f) => f.endsWith(".tsx") && !f.endsWith(".test.tsx"));

describe("kolejność nagłówków w komponentach kalkulatorów", () => {
  it.each(FILES)("%s nie przeskakuje poziomów", (file) => {
    // `<SectionTitle>` renders an `h2`, so it counts as level 2.
    const levels = [...readFileSync(join(DIR, file), "utf8").matchAll(/<h([1-6])[\s>]|<(SectionTitle)[\s>]/g)].map((m) =>
      m[2] ? 2 : Number(m[1]),
    );
    let previous = 1;
    for (const level of levels) {
      expect(level, `${file}: <h${level}> po <h${previous}>`).toBeLessThanOrEqual(previous + 1);
      previous = level;
    }
  });
});

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// WCAG 2.4.1: layouty z menu (publiczny, panel, admin, 404) mają link „Przejdź do treści”,
// a `main#tresc` przyjmuje fokus programowy (tabIndex=-1), żeby skok działał też w Safari.
const LAYOUTS = ["(public)/layout.tsx", "app/layout.tsx", "admin/layout.tsx", "not-found.tsx", "error.tsx", "global-error.tsx"];

describe.each(LAYOUTS)("%s", (file) => {
  const src = readFileSync(join(__dirname, file), "utf8");
  it.skipIf(file.endsWith("error.tsx"))("ma SkipLink przed nawigacją", () => {
    expect(src).toContain("<SkipLink />");
  });
  it("main#tresc ma tabIndex={-1}", () => {
    expect(src).toMatch(/<main id="tresc" tabIndex=\{-1\}/);
  });
});

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Suspense fallbacks in detail/admin routes must be announced (role=status via <Loading>), #1240.
const ROUTES = [
  "app/dziennik/[id]/page.tsx",
  "app/starty/[id]/page.tsx",
  "app/trener/[id]/page.tsx",
  "admin/page.tsx",
  "admin/[slug]/page.tsx",
];

describe("Suspense fallbacks", () => {
  it.each(ROUTES)("%s uses <Loading> with text", (route) => {
    const src = readFileSync(join(__dirname, route), "utf8");
    expect(src).toMatch(/fallback=\{<Loading text=\{t\("[a-z.]+"\)\} \/>\}/);
    expect(src).not.toContain('text-muted">…</p>');
  });
});

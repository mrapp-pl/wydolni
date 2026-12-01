import { describe, expect, it } from "vitest";
import { serverContent } from "./content";
import { pl } from "./pl";

// Strona publiczna = obiekt tekstów z `title`, `description` i `lead`; opis trafia do <meta name="description">,
// a wyszukiwarki ucinają go po ok. 160 znakach (#676).
const MAX_DESCRIPTION = 160;
// To opis wariantu planu na ekranie, nie meta strony.
const NOT_META = new Set(["plan.runWalk.description"]);

function collect(node: unknown, path: string, out: { path: string; text: string }[]): void {
  if (typeof node !== "object" || node === null) return;
  const o = node as Record<string, unknown>;
  if (typeof o.title === "string" && typeof o.description === "string" && typeof o.lead === "string") {
    out.push({ path: `${path}.description`, text: o.description });
  }
  for (const [k, v] of Object.entries(o)) collect(v, path ? `${path}.${k}` : k, out);
}

describe("opisy meta stron (title + description + lead)", () => {
  const found: { path: string; text: string }[] = [];
  collect(pl, "", found);
  collect(serverContent, "server", found); // teksty tylko-serwerowe (poradniki) też są metadanymi stron
  found.splice(0, found.length, ...found.filter((f) => !NOT_META.has(f.path)));

  it("znajduje opisy stron", () => {
    expect(found.length).toBeGreaterThan(20);
  });

  it.each(found.map((f) => [f.path, f.text] as const))("%s ma ≤ 160 znaków", (_path, text) => {
    expect(text.length).toBeLessThanOrEqual(MAX_DESCRIPTION);
  });
});

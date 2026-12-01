import { describe, expect, it } from "vitest";
import { serverContent } from "./content";
import { pl } from "./pl";

// Tytuł strony (title + description + lead/h1) z przyrostkiem „ · Wydolni” ma ≤ 60 znaków,
// bo wyszukiwarki ucinają dłuższe (#240).
const MAX_TITLE = 60;
const SUFFIX = ` · ${pl.app.name}`;

function collect(node: unknown, path: string, out: { path: string; text: string }[]): void {
  if (typeof node !== "object" || node === null) return;
  const o = node as Record<string, unknown>;
  if (typeof o.title === "string" && typeof o.description === "string" && (typeof o.lead === "string" || typeof o.h1 === "string")) {
    out.push({ path: `${path}.title`, text: o.title });
  }
  for (const [k, v] of Object.entries(o)) collect(v, path ? `${path}.${k}` : k, out);
}

describe("tytuły stron z przyrostkiem", () => {
  const found: { path: string; text: string }[] = [];
  collect(pl, "", found);
  collect(serverContent, "server", found); // teksty tylko-serwerowe (poradniki) też są metadanymi stron

  it("znajduje tytuły stron", () => {
    expect(found.length).toBeGreaterThan(20);
  });

  it.each(found.map((f) => [f.path, f.text] as const))("%s: z przyrostkiem ≤ 60 znaków", (_path, text) => {
    expect(text.length + SUFFIX.length).toBeLessThanOrEqual(MAX_TITLE);
  });
});

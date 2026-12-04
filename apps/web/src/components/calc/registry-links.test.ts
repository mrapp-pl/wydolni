import { describe, expect, it } from "vitest";
import { CALCULATORS } from "./registry";

// Internal-linking guard for calculator pages: curated "related calculators" must stay valid, and no calculator
// may become an orphan (a page nothing else links to) when the registry grows.
const ids = new Set(CALCULATORS.map((c) => c.id));
const inbound = new Map<string, number>(CALCULATORS.map((c) => [c.id, 0]));
for (const c of CALCULATORS) for (const r of c.related) inbound.set(r, (inbound.get(r) ?? 0) + 1);

describe("calculator registry: related links", () => {
  it("every calculator links to at least 2 others, never itself, with no duplicates and no dead ids", () => {
    for (const c of CALCULATORS) {
      expect(c.related.length, c.id).toBeGreaterThanOrEqual(2);
      expect(c.related, c.id).not.toContain(c.id);
      expect(new Set(c.related).size, c.id).toBe(c.related.length);
      for (const r of c.related) expect(ids.has(r), `${c.id} -> ${r}`).toBe(true);
    }
  });

  it("every calculator is linked from at least one other calculator (no orphans)", () => {
    const orphans = CALCULATORS.filter((c) => (inbound.get(c.id) ?? 0) === 0).map((c) => c.id);
    expect(orphans).toEqual([]);
  });

  it("registry slugs are unique", () => {
    expect(new Set(CALCULATORS.map((c) => c.slug)).size).toBe(CALCULATORS.length);
  });
});

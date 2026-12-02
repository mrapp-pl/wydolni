import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import sitemap from "@/app/sitemap";
import { TOOLS } from "./tools";
import { DEFAULT_NEXT, NEXT_LINKS, nextStepsFor, TOOL_NEXT, type NextId } from "./tool-next";

const sitemapPaths = new Set(sitemap().map((e) => new URL(e.url).pathname));

describe("tool-next (Co dalej? pod narzędziami)", () => {
  it("every tool directory has 2-3 steps", () => {
    for (const tool of TOOLS) {
      const ids = TOOL_NEXT[tool.slug];
      expect(ids, tool.slug).toBeDefined();
      expect(ids!.length, tool.slug).toBeGreaterThanOrEqual(2);
      expect(ids!.length, tool.slug).toBeLessThanOrEqual(3);
      expect(new Set(ids).size, tool.slug).toBe(ids!.length);
    }
  });

  it("the map has no entry for a missing tool", () => {
    const dir = join(__dirname, "../app/(public)/narzedzia");
    const dirs = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    for (const slug of Object.keys(TOOL_NEXT)) expect(dirs, slug).toContain(slug);
  });

  it("no link points to a missing route (every target is in the sitemap)", () => {
    for (const [id, href] of Object.entries(NEXT_LINKS)) expect(sitemapPaths.has(href), `${id} → ${href}`).toBe(true);
  });

  it("every step has a label in the translations", () => {
    for (const id of Object.keys(NEXT_LINKS) as NextId[]) {
      const key = `calc.toolNext.${id}`;
      expect(t(key as never), key).not.toBe(key);
    }
  });

  it("falls back to defaults for an unknown tool and returns null for the index", () => {
    expect(nextStepsFor("/narzedzia/nowe-narzedzie")?.map((s) => s.id)).toEqual([...DEFAULT_NEXT]);
    expect(nextStepsFor("/narzedzia")).toBeNull();
    expect(nextStepsFor("/kalkulatory/trail")).toBeNull();
    expect(nextStepsFor("/narzedzia/sztafeta/")?.length).toBe(3);
  });
});

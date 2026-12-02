import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Guard: two modules re-exported by index.ts via `export *` must never export the same runtime name.
describe("core barrel", () => {
  it("has no duplicate export names across re-exported modules", async () => {
    const source = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
    const modules = [...source.matchAll(/export \* from "\.\/([^"]+)"/g)].map((m) => m[1] as string);
    expect(modules.length).toBeGreaterThan(5);
    const owners = new Map<string, string>();
    const duplicates: string[] = [];
    for (const mod of modules) {
      const ns = (await import(`./${mod}.ts`)) as Record<string, unknown>;
      for (const name of Object.keys(ns)) {
        const prev = owners.get(name);
        if (prev !== undefined && prev !== mod) duplicates.push(`${name} (${prev}, ${mod})`);
        else owners.set(name, mod);
      }
    }
    expect(duplicates).toEqual([]);
  });
});

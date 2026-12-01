import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, "..");

/** Moduły użyte w układzie głównym trafiają do paczki KAŻDEJ strony — słownik tłumaczeń (ok. 230 KB) nie może tam wejść. */
function imports(file: string): string[] {
  const code = readFileSync(file, "utf8");
  return [...code.matchAll(/^(?:import|export)\s(?!type\s)[^;]*?from\s+"([^"]+)"/gm)].map((m) => m[1]!);
}

function resolveLocal(from: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? resolve(src, spec.slice(2)) : spec.startsWith(".") ? resolve(dirname(from), spec) : null;
  if (!base) return null;
  for (const ext of [".tsx", ".ts", "/index.tsx", "/index.ts"]) {
    try {
      readFileSync(base + ext);
      return base + ext;
    } catch {
      // próbujemy następne rozszerzenie
    }
  }
  return null;
}

describe("układ główny a rozmiar paczki", () => {
  it("komponenty klienckie z layout.tsx nie importują słownika tłumaczeń", () => {
    const layout = resolve(here, "layout.tsx");
    const seen = new Set<string>();
    const offenders: string[] = [];
    const queue = imports(layout)
      .map((s) => resolveLocal(layout, s))
      .filter((f): f is string => f !== null && readFileSync(f, "utf8").startsWith('"use client"'));
    while (queue.length) {
      const file = queue.pop()!;
      if (seen.has(file)) continue;
      seen.add(file);
      for (const spec of imports(file)) {
        if (spec.startsWith("@wydolni/ui-tokens/i18n")) offenders.push(`${file.replace(src, "src")} → ${spec}`);
        const next = resolveLocal(file, spec);
        if (next) queue.push(next);
      }
    }
    expect(offenders).toEqual([]);
  });
});

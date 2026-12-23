import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Zapadka wydajności: ciężkie pakiety (SDK modelu, asystent, agenci, marked, Supabase) w plikach "use client"
// trafiają do paczki JS przeglądarki. Dziś robią to tylko pliki panelu /app (za logowaniem) — lista poniżej
// nie może rosnąć; nowy plik klienta z takim importem = świadoma decyzja (dynamic import albo komponent serwerowy).
const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
// `import type` znika przy kompilacji, więc go pomijamy; podścieżki pakietów (np. @wydolni/assistant/protocol) liczą się tak samo.
const HEAVY = /^import\s+(?!type\s)[^;]*?from\s+"(?:@anthropic-ai\/sdk|@wydolni\/assistant|@wydolni\/agents|marked|@supabase\/supabase-js)(?:\/[^"]*)?"/m;
const ALLOWED = [
  "components/assistant/AiWorkspace.tsx",
  "components/assistant/CoachScreen.tsx",
  "components/nutrition/AiMealPanel.tsx",
  "lib/ai-client.ts",
];
const walk = (dir: string): string[] =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));

describe("ciężkie pakiety w kodzie klienta", () => {
  it("lista plików klienckich z importem ciężkich pakietów nie rośnie", () => {
    const found = walk(SRC)
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f))
      .filter((f) => {
        const code = fs.readFileSync(f, "utf8");
        return /^["']use client["']/.test(code) && HEAVY.test(code);
      })
      .map((f) => path.relative(SRC, f).split(path.sep).join("/"))
      .sort();
    expect(found).toEqual(ALLOWED);
  });
});

// `@wydolni/core` re-exports every module, and the browser then downloads all of them (exercise library, catalogues,
// schemas) on the screen that needed one function. Panel and shared code imports the module it uses: @wydolni/core/<module>.
describe("core imports in browser code", () => {
  // Sign-in and onboarding are outside the daily panel; their import can change together with other work on that screen.
  const NOT_YET = new Set(["components/auth/OnboardingForm.tsx"]);
  it("panel, components and lib never import the whole core package", () => {
    const barrel = /^(?:import|export)\s+(?!type\s)[^;]*?from\s+"@wydolni\/core"/m;
    const found = ["components", "lib", "app/app"]
      .flatMap((dir) => walk(path.join(SRC, dir)))
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\./.test(f) && barrel.test(fs.readFileSync(f, "utf8")))
      .map((f) => path.relative(SRC, f).split(path.sep).join("/"))
      .filter((f) => !NOT_YET.has(f));
    expect(found).toEqual([]);
  });
});

// The layout (menu, search, account gate) is part of every panel page, so what it imports is paid for on all of them.
describe("code behind every panel page", () => {
  const ROOT = path.join(SRC, "../../..");
  const resolve = (from: string, spec: string): string | null => {
    const pkg = /^@wydolni\/([\w-]+)(?:\/(.+))?$/.exec(spec);
    const base = spec.startsWith("@/")
      ? path.join(SRC, spec.slice(2))
      : spec.startsWith(".")
        ? path.join(path.dirname(from), spec)
        : pkg
          ? path.join(ROOT, "packages", pkg[1]!, "src", pkg[2] ?? "index")
          : null;
    if (!base) return null;
    return [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts"), path.join(base, "index.tsx")].find((f) => fs.existsSync(f) && fs.statSync(f).isFile()) ?? null;
  };
  /** Everything the file loads at start: static value imports, followed through. */
  function loaded(entry: string): Set<string> {
    const seen = new Set([entry]);
    for (const file of seen) {
      if (!path.isAbsolute(file)) continue;
      for (const m of fs.readFileSync(file, "utf8").matchAll(/^(?:import|export)\s+(?!type\s)(?:[^;"']*?from\s+)?["']([^"']+)["']/gm)) seen.add(resolve(file, m[1]!) ?? m[1]!);
    }
    return seen;
  }

  it("holds neither the exercise catalogue nor the schema library", () => {
    const files = [...loaded(path.join(SRC, "app/app/layout.tsx"))];
    expect(files.some((f) => f.endsWith("components/panel/PanelNav.tsx"))).toBe(true); // the walk follows imports
    expect(files.filter((f) => f === "zod" || /strength-(exercises|catalog)\.ts$/.test(f))).toEqual([]);
  });
});

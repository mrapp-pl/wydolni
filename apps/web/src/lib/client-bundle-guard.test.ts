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
  "lib/ai-status.ts",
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

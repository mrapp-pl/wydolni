import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Zapadka: logi bez danych osobowych i tokenów (CLAUDE.md). Surowy obiekt błędu (`console.error(error)`) niesie
// komunikat dostawcy, adresy, czasem fragmenty żądania — logujemy tylko typ (`error.name`) albo kod. Test sprawdza
// kod serwerowy aplikacji web; nowy `console.*` z gołą zmienną błędu albo ciałem żądania pada.

const SRC = fileURLToPath(new URL("..", import.meta.url));

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

const files = walk(SRC).filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.(ts|tsx)$/.test(f));

/**
 * Argumenty wywołań `console.x(...)` (do pierwszego `);`). Literały obiektów `{ kind: error.name }` wycinamy — tam
 * świadomie wybieramy pojedyncze, bezpieczne pola; pilnujemy tylko gołych argumentów.
 */
function consoleCalls(text: string): string[] {
  return [...text.matchAll(/console\.(?:log|info|warn|error|debug)\(([^;]*?)\);/g)].map((m) => m[1]!.replace(/\{[^{}]*\}/g, "{}"));
}

/** Zmienne, które zwykle trzymają błąd, żądanie, odpowiedź albo dane użytkownika. */
const RISKY_ARG = /(?:^|[,\s(])(?:error|err|e|cause|request|req|response|res|body|headers|cookies?|token|session|user|email|formData|payload)\s*(?:[,)]|$)/;

describe("higiena logów", () => {
  it("znajduje wywołania console (test nie przechodzi pusty)", () => {
    expect(files.flatMap((f) => consoleCalls(readFileSync(f, "utf8"))).length).toBeGreaterThan(0);
  });

  it("żaden console.* w kodzie web nie dostaje surowego błędu, żądania ani danych użytkownika", () => {
    const offenders = files.flatMap((f) =>
      consoleCalls(readFileSync(f, "utf8"))
        .filter((args) => RISKY_ARG.test(args))
        .map((args) => `${relative(SRC, f).split("\\").join("/")}: console(${args.trim()})`),
    );
    expect(offenders).toEqual([]);
  });

  it("wykrywa gołe zmienne (test samego wzorca)", () => {
    for (const bad of ["error", '"x", error', "err", '"x", e', "request.headers", "req", "session"]) {
      // `request.headers` nie jest gołą zmienną — oczekujemy trafienia tylko dla pozostałych.
      expect(RISKY_ARG.test(bad)).toBe(bad !== "request.headers");
    }
    const [call] = consoleCalls('console.error("x", { kind: error instanceof Error ? error.name : typeof error, status });');
    expect(RISKY_ARG.test(call!)).toBe(false); // pola w literale obiektu są wybrane świadomie
    expect(RISKY_ARG.test(consoleCalls("console.error(error);")[0]!)).toBe(true);
  });
});

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(__dirname, "globals.css"), "utf8");

describe("globals.css — dostępność", () => {
  it("respektuje prefers-reduced-motion (animacje i przejścia wyłączone)", () => {
    const block = css.slice(css.indexOf("prefers-reduced-motion: reduce"));
    expect(block).toContain("animation-duration: 0.01ms");
    expect(block).toContain("transition-duration: 0.01ms");
    expect(block).toContain("scroll-behavior: auto");
  });

  it("scroll-padding-bottom chroni fokus przed dolnym paskiem zakładek (WCAG 2.4.11)", () => {
    expect(css).toMatch(/scroll-padding-bottom:\s*calc\(4\.5rem \+ env\(safe-area-inset-bottom\)\)/);
    // Pasek ma min-h-14 (3,5 rem), więc zapas 4,5 rem go przykrywa z marginesem.
    const nav = readFileSync(join(__dirname, "../components/panel/PanelNav.tsx"), "utf8");
    expect(nav).toContain("min-h-14");
  });

  it("checkboxy i radio mają kolor akcentu w warstwie base (#135)", () => {
    expect(css).toMatch(/@layer base\s*\{\s*input\[type="checkbox"\],\s*input\[type="radio"\]\s*\{\s*accent-color:\s*var\(--accent\);/);
  });

  it("nagłówki mają text-wrap: balance, akapity i listy pretty — w warstwie base", () => {
    expect(css).toMatch(/@layer base\s*\{\s*h1,\s*h2,\s*h3\s*\{\s*text-wrap:\s*balance;\s*\}\s*p,\s*li,\s*figcaption\s*\{\s*text-wrap:\s*pretty;/);
  });

  it("zachowuje widoczny fokus klawiatury", () => {
    expect(css).toContain(":focus-visible");
  });

  it("pola formularzy na dotyku mają 16 px (iOS nie przybliża strony po fokusie)", () => {
    const block = css.slice(css.indexOf("@media (pointer: coarse)"));
    expect(block).toContain("textarea");
    expect(block).toMatch(/font-size:\s*16px/);
  });

  it("reguła 16 px jest poza @layer — inaczej klasy text-md/text-sm (14–15 px) ją nadpisują", () => {
    const at = css.indexOf("@media (pointer: coarse)");
    // Liczymy nawiasy klamrowe przed regułą: na poziomie głównym głębokość musi wynosić 0.
    const depth = [...css.slice(0, at)].reduce((d, ch) => d + (ch === "{" ? 1 : ch === "}" ? -1 : 0), 0);
    expect(at).toBeGreaterThan(-1);
    expect(depth).toBe(0);
  });

  it("viewport-fit=cover idzie w parze z marginesami safe-area", () => {
    const layout = readFileSync(join(__dirname, "layout.tsx"), "utf8");
    expect(layout).toContain('viewportFit: "cover"');
    expect(css).toContain("env(safe-area-inset-left)");
    expect(css).toContain("env(safe-area-inset-right)");
  });

  it("elementy interaktywne mają touch-action: manipulation (bez zoomu po podwójnym stuknięciu), poza @layer", () => {
    const at = css.indexOf("touch-action: manipulation");
    expect(at).toBeGreaterThan(-1);
    const depth = [...css.slice(0, at)].reduce((d, ch) => d + (ch === "{" ? 1 : ch === "}" ? -1 : 0), 0);
    expect(depth).toBe(1); // wewnątrz własnego bloku reguły, nie w @layer
    expect(css.slice(css.lastIndexOf("a,", at), at)).toContain("button");
  });

  it("długie listy mogą pomijać rysowanie poza ekranem (content-visibility) z zarezerwowaną wysokością", () => {
    const block = css.slice(css.indexOf("@utility offscreen-skip"));
    expect(block).toContain("content-visibility: auto");
    expect(block).toContain("contain-intrinsic-size: auto");
    const journal = readFileSync(join(__dirname, "../components/journal/JournalScreen.tsx"), "utf8");
    expect(journal).toContain("offscreen-skip");
  });

  it("fokus klawiatury: globalny :focus-visible rysuje obrys, a żadna klasa go nie usuwa bez zastępstwa", () => {
    expect(css).toMatch(/:focus-visible\s*\{\s*outline:\s*2px solid var\(--accent\)/);
    expect(css).not.toMatch(/outline(-style)?:\s*(none|0)\b/);

    const root = join(__dirname, "..");
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const path = join(dir, entry.name);
        if (entry.isDirectory()) walk(path);
        else if (/\.tsx?$/.test(entry.name) && !/\.test\./.test(entry.name)) {
          const lines = readFileSync(path, "utf8").split("\n");
          lines.forEach((line, i) => {
            if (!/(^|[\s"'`:])(?:focus(?:-visible)?:)?outline-(?:none|0)\b/.test(line)) return;
            // Dozwolone tylko: cel fokusu programowego (tabIndex={-1}, np. <main>, nagłówek po błędzie) — nie jest w kolejności Tab.
            if (/tabIndex=\{-1\}/.test(lines.slice(Math.max(0, i - 3), i + 4).join(" "))) return;
            // albo zastępstwo w tej samej linii (ring / własny obrys).
            if (/(focus(-visible)?:ring|focus(-visible)?:outline-(?!none|0))/.test(line)) return;
            offenders.push(`${path.slice(root.length + 1)}:${i + 1}`);
          });
        }
      }
    };
    walk(root);
    expect(offenders).toEqual([]);
  });

  it("ma blok forced-colors: zaznaczone opcje i znaczniki wykresów widoczne w trybie wysokiego kontrastu", () => {
    const block = css.slice(css.indexOf("@media (forced-colors: active)"));
    expect(block).toContain('[aria-checked="true"]');
    expect(block).toContain('[aria-pressed="true"]');
    expect(block).toContain("[aria-current]");
    expect(block).toContain("outline: 2px solid Highlight");
    expect(block).toContain("border: 1px solid CanvasText");
  });
});

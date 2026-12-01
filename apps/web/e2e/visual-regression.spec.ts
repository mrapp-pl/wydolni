import { expect, test } from "@playwright/test";

// Prosta regresja wizualna bez zrzutów wzorcowych (zrzuty zależą od systemu i są kruche w CI) i bez płatnych usług.
// Każda strona z /sitemap.xml, telefon (375 px) i desktop (1280 px), motyw jasny i ciemny — jeden kontekst na wariant.
// Sprawdza: zepsute obrazy i lokalne odpowiedzi >= 400, CLS, czcionki i widoczność tekstu, pustą stronę, jasność tła.
// Zewnętrzne żądania są pomijane. Znane, jeszcze nienaprawione błędy: lista KNOWN niżej (klucz: "ścieżka|kategoria").
const KNOWN = new Set<string>([
  // Realny CLS 0.1–0.56 (treść pod narzędziem skacze po hydratacji; zmierzone na buildzie main, powtarzalnie):
  "/kalkulatory/progresja-tygodnia|cls", // TODO #1081
  "/narzedzia/marszobieg|cls", // TODO #1081
  "/narzedzia/stoper-interwalow|cls", // TODO #1081
  "/narzedzia/trening-grupowy|cls", // TODO #1081
  "/kalkulatory/wyzwanie-4-tygodnie|cls", // TODO #1081
  "/narzedzia/karta-startu|cls", // TODO #1081
  "/plan-na-cel|cls", // TODO #1081
]);

const BASE = "http://127.0.0.1:3100";
const CLS_LIMIT = 0.1;
const variants = [
  { name: "telefon 375 px", width: 375, height: 740 },
  { name: "desktop 1280 px", width: 1280, height: 800 },
];
const schemes = ["light", "dark"] as const;

test.describe.configure({ mode: "parallel" });

for (const v of variants) {
  for (const scheme of schemes) {
    test(`regresja wizualna: ${v.name}, motyw ${scheme === "dark" ? "ciemny" : "jasny"}`, async ({ browser }) => {
      test.setTimeout(170_000);
      const ctx = await browser.newContext({ colorScheme: scheme, viewport: { width: v.width, height: v.height }, baseURL: BASE });
      // CLS liczony od początku dokumentu (bez zdarzeń po interakcji użytkownika)
      await ctx.addInitScript(() => {
        const w = window as unknown as { __cls: number };
        w.__cls = 0;
        try {
          new PerformanceObserver((list) => {
            for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) {
              if (!e.hadRecentInput) w.__cls += e.value;
            }
          }).observe({ type: "layout-shift", buffered: true });
        } catch {
          /* przeglądarka bez layout-shift */
        }
      });
      const page = await ctx.newPage();
      const xml = await (await ctx.request.get("/sitemap.xml")).text();
      const paths = [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname))];
      expect(paths.length).toBeGreaterThan(10);

      let current = "";
      const problems: string[] = [];
      const report = (path: string, kind: string, msg: string) => {
        if (!KNOWN.has(`${path}|${kind}`)) problems.push(`${path}: [${kind}] ${msg}`);
      };
      page.on("response", (res) => {
        if (res.url().startsWith(BASE) && res.status() >= 400) report(current, "http", `${res.status()} ${new URL(res.url()).pathname}`);
      });

      for (const path of paths) {
        current = path;
        const res = await page.goto(path, { waitUntil: "load" });
        if (res?.status() !== 200) {
          report(path, "status", String(res?.status()));
          continue;
        }
        await page.waitForTimeout(150);
        const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
        if (cls >= CLS_LIMIT) report(path, "cls", `CLS ${cls.toFixed(3)} >= ${CLS_LIMIT}`);

        // leniwe obrazy: przewiń do końca, potem poczekaj na dokończenie ładowania
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += 1000) {
            window.scrollTo(0, y);
            await new Promise((r) => setTimeout(r, 10));
          }
          window.scrollTo(0, 0);
          const deadline = Date.now() + 3000;
          while (Date.now() < deadline && [...document.images].some((i) => !i.complete)) await new Promise((r) => setTimeout(r, 50));
        });

        const info = await page.evaluate(async () => {
          await document.fonts.ready;
          const lum = (c: string) => {
            const m = c.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0];
            const [r, g, b] = m.slice(0, 3).map((x) => {
              const s = (x ?? 0) / 255;
              return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
          };
          const bgOf = (el: Element | null): string => {
            for (let e = el; e; e = e.parentElement) {
              const c = getComputedStyle(e).backgroundColor;
              const a = c.match(/[\d.]+/g)?.map(Number)[3];
              if (c !== "transparent" && a !== 0) return c;
            }
            return getComputedStyle(document.documentElement).backgroundColor;
          };
          const main = document.querySelector("main");
          const h1 = document.querySelector("h1");
          const lb = lum(bgOf(document.body));
          const lt = h1 ? lum(getComputedStyle(h1).color) : null;
          const lh = h1 ? lum(bgOf(h1)) : null;
          return {
            broken: [...document.images].filter((i) => i.currentSrc !== "" && (!i.complete || i.naturalWidth === 0)).map((i) => i.currentSrc),
            fonts: document.fonts.status,
            textLen: (main?.textContent ?? "").replace(/\s+/g, " ").trim().length,
            mainHeight: main ? main.getBoundingClientRect().height : 0,
            bgLum: lb,
            contrast: lt === null || lh === null ? null : (Math.max(lt, lh) + 0.05) / (Math.min(lt, lh) + 0.05),
          };
        });
        for (const src of info.broken) report(path, "img", `zepsuty obraz ${src.replace(BASE, "")}`);
        if (info.fonts !== "loaded") report(path, "fonts", `document.fonts.status = ${info.fonts}`);
        if (info.contrast !== null && info.contrast < 3) report(path, "text", `nagłówek h1 prawie niewidoczny (kontrast ${info.contrast.toFixed(2)})`);
        if (info.textLen < 200) report(path, "empty", `main ma ${info.textLen} znaków tekstu (min. 200)`);
        if (info.mainHeight < 300) report(path, "empty", `main ma wysokość ${Math.round(info.mainHeight)} px (min. 300)`);
        if (scheme === "dark" && info.bgLum > 0.2) report(path, "theme", `ciemny motyw, a tło jasne (L=${info.bgLum.toFixed(2)})`);
        if (scheme === "light" && info.bgLum < 0.6) report(path, "theme", `jasny motyw, a tło ciemne (L=${info.bgLum.toFixed(2)})`);
      }
      await ctx.close();
      expect(problems, problems.join("\n")).toEqual([]);
    });
  }
}

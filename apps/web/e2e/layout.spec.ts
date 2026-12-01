import { expect, test } from "@playwright/test";

// Proste testy regresji układu bez płatnych usług i bez zrzutów wzorcowych:
// na kluczowych stronach nic nie wystaje poza ekran ani nie ma poziomego przewijania
// przy wąskim telefonie (320 px), tablecie (768 px) i desktopie (1280 px).
const pages = [
  "/",
  "/kalkulatory",
  "/kalkulatory/tempo-czas-dystans",
  "/kalkulatory/prognoza-wyniku",
  "/tempo",
  "/tempo/maraton-3-30",
  "/tabela-tempa/10-km",
  "/narzedzia/karta-startu",
  "/narzedzia/marszobieg",
  "/narzedzia/czasy-odcinkow",
  "/narzedzia/tabliczka-tempa",
  "/slownik",
  "/blog",
  "/katalog",
  "/plan-na-cel",
  "/plany/maraton",
  "/kalkulatory/tempo-na-10-km",
  "/kalkulatory/tempo-na-maraton",
  "/kalkulatory/strefy-tetna",
  "/tabela-tempa/maraton",
  "/bieganie/krakow",
  "/zmiany",
];
const widths = [320, 768, 1280];

for (const width of widths) {
  test(`układ ${width} px: brak poziomego przewijania i elementów poza ekranem`, async ({ browser }) => {
    test.setTimeout(120_000);
    const context = await browser.newContext({ viewport: { width, height: 800 }, baseURL: "http://127.0.0.1:3100" });
    const page = await context.newPage();
    const problems: string[] = [];
    for (const path of pages) {
      const res = await page.goto(path, { waitUntil: "load" });
      if (res?.status() !== 200) {
        problems.push(`${path}: status ${res?.status()}`);
        continue;
      }
      const wide = await page.evaluate(() => {
        const vw = window.innerWidth;
        const bad: string[] = [];
        if (document.documentElement.scrollWidth > vw) bad.push(`scrollWidth ${document.documentElement.scrollWidth} > ${vw}`);
        for (const el of document.querySelectorAll("main *, header *, footer *")) {
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          // elementy w przewijalnym kontenerze (tabele) mogą być szersze — pomijamy ich potomków
          if (el.closest("[class*='overflow-x'], [tabindex]")) continue;
          if (r.right > vw + 1 || r.left < -1) bad.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)} [${Math.round(r.left)}–${Math.round(r.right)}]`);
          if (bad.length >= 3) break;
        }
        return bad;
      });
      for (const w of wide) problems.push(`${path}: ${w}`);
    }
    await context.close();
    expect(problems, problems.join("\n")).toEqual([]);
  });
}

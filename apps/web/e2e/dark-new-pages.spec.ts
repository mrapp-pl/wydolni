import { expect, test } from "@playwright/test";

// Ciemny motyw systemu na nowszych stronach: tło strony jest ciemne, tekst jasny, brak poziomego przewijania.
// Bez zrzutów (porównanie pikseli różni się między przeglądarkami) — sprawdzamy kontrakt kolorów.
const PAGES = ["/starty", "/plany/maraton", "/tabela-tempa/10-km", "/tabela-przeliczen-wynikow", "/kalkulatory/predkosc-pionowa"];

function luminance(rgb: string): number {
  const m = rgb.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0];
  const [r, g, b] = m.slice(0, 3).map((c) => {
    const v = c! / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

for (const scheme of ["dark", "light"] as const) {
  test.describe(`motyw systemu: ${scheme}`, () => {
    test.use({ colorScheme: scheme, viewport: { width: 375, height: 740 } });
    for (const path of PAGES) {
      test(`${path}: kontrast tła i tekstu, bez poziomego przewijania`, async ({ page }) => {
        await page.goto(path);
        const { bg, fg, overflow } = await page.evaluate(() => {
          const body = getComputedStyle(document.body);
          const h1 = getComputedStyle(document.querySelector("h1")!);
          return { bg: body.backgroundColor, fg: h1.color, overflow: document.documentElement.scrollWidth - window.innerWidth };
        });
        const [lb, lf] = [luminance(bg), luminance(fg)];
        const ratio = (Math.max(lb, lf) + 0.05) / (Math.min(lb, lf) + 0.05);
        expect(ratio, `${bg} / ${fg}`).toBeGreaterThan(4.5);
        expect(overflow).toBeLessThanOrEqual(1);
        if (scheme === "dark") expect(lb).toBeLessThan(lf);
      });
    }
  });
}

import { expect, test } from "@playwright/test";

// Proste regresje wizualne bez zrzutów wzorcowych i płatnych usług: motyw jasny/ciemny faktycznie zmienia
// tło i kolor tekstu, a widok do druku (karta startu, wyzwanie) ukrywa nawigację.
const pages = ["/", "/kalkulatory/tempo-czas-dystans", "/tempo", "/slownik", "/blog", "/narzedzia/karta-startu"];

function luminance([r, g, b]: number[]): number {
  const f = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!);
}

for (const scheme of ["light", "dark"] as const) {
  test(`motyw ${scheme}: tło strony i tekst mają właściwą jasność i kontrast ≥ 7:1`, async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: scheme, baseURL: "http://127.0.0.1:3100", viewport: { width: 375, height: 740 } });
    const page = await ctx.newPage();
    const problems: string[] = [];
    for (const path of pages) {
      await page.goto(path, { waitUntil: "load" });
      const { bg, fg } = await page.evaluate(() => {
        const rgb = (c: string) => (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
        const body = getComputedStyle(document.body);
        const h1 = getComputedStyle(document.querySelector("h1") ?? document.body);
        return { bg: rgb(body.backgroundColor), fg: rgb(h1.color) };
      });
      const lb = luminance(bg);
      const lf = luminance(fg);
      if (scheme === "dark" && lb > 0.2) problems.push(`${path}: ciemny motyw, a tło jasne (L=${lb.toFixed(2)})`);
      if (scheme === "light" && lb < 0.7) problems.push(`${path}: jasny motyw, a tło ciemne (L=${lb.toFixed(2)})`);
      const ratio = (Math.max(lb, lf) + 0.05) / (Math.min(lb, lf) + 0.05);
      if (ratio < 7) problems.push(`${path}: kontrast nagłówka do tła ${ratio.toFixed(1)}:1`);
    }
    await ctx.close();
    expect(problems, problems.join("\n")).toEqual([]);
  });
}

test("widok do druku: strony bez poziomego przewijania, a link „Przejdź do treści” nie wchodzi na wydruk", async ({ page }) => {
  await page.setViewportSize({ width: 794, height: 1123 }); // A4 przy 96 dpi
  for (const path of ["/narzedzia/karta-startu", "/kalkulatory/wyzwanie-4-tygodnie", "/plany/od-zera-do-5-km"]) {
    await page.goto(path, { waitUntil: "load" });
    await page.emulateMedia({ media: "print" });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `${path}: poziome przewijanie w druku`).toBeLessThanOrEqual(0);
    await expect(page.getByRole("link", { name: "Przejdź do treści" })).not.toBeInViewport();
    await page.emulateMedia({ media: "screen" });
  }
});

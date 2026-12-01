import { expect, test } from "@playwright/test";

// Wszystkie kalkulatory i narzędzia z sitemap.xml (nie z ręcznej listy — nowe strony łapią się same):
// status 200, jeden widoczny h1, brak poziomego przewijania na 320 i 1280 px oraz w trybie ciemnym.
// Bez sieci, kont i sekretów.
// Znane błędy układu: ścieżka → szerokość, przy której pomijamy sprawdzenie przewijania. Usuń wpis po naprawie.
const KNOWN_OVERFLOW: Record<string, number> = { "/narzedzia/tempo-na-trasie": 320 }; // #1026
const THEMES = ["light", "dark"] as const;
const WIDTHS = [320, 1280];

for (const width of WIDTHS) {
  for (const scheme of THEMES) {
    test(`kalkulatory i narzędzia: układ ${width} px, motyw ${scheme}`, async ({ browser, request }) => {
      test.setTimeout(180_000);
      const xml = await (await request.get("/sitemap.xml")).text();
      const paths = [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname))].filter(
        (p) => p.startsWith("/kalkulatory/") || p.startsWith("/narzedzia/"),
      );
      expect(paths.length).toBeGreaterThan(20);
      const context = await browser.newContext({ viewport: { width, height: 800 }, colorScheme: scheme, baseURL: "http://127.0.0.1:3100" });
      const page = await context.newPage();
      const problems: string[] = [];
      for (const path of paths) {
        const res = await page.goto(path, { waitUntil: "load" });
        if (res?.status() !== 200) {
          problems.push(`${path}: status ${res?.status()}`);
          continue;
        }
        const h1 = await page.locator("h1:visible").count();
        if (h1 !== 1) problems.push(`${path}: ${h1} widocznych h1`);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        if (over > 1 && KNOWN_OVERFLOW[path] !== width) problems.push(`${path}: poziome przewijanie o ${over} px`);
      }
      await context.close();
      expect(problems, problems.join("\n")).toEqual([]);
    });
  }
}

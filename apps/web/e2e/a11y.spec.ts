import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

// axe-core w prawdziwej przeglądarce na zbudowanych stronach z sitemap (kontrast i układ,
// których jsdom w src/test/a11y*.test.tsx nie sprawdza). Bez sieci i bez kont.
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

type Violation = { id: string; impact: string | null; nodes: { target: unknown[] }[] };

async function runAxe(page: Page): Promise<string[]> {
  await page.evaluate(axeSource);
  const violations = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (c: Document, o: object) => Promise<{ violations: Violation[] }> } }).axe;
    const res = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
    return res.violations;
  });
  return violations.map((v) => `${v.id} (${v.impact}) ×${v.nodes.length}: ${v.nodes.slice(0, 2).map((n) => String(n.target.join(" "))).join(" ; ")}`);
}

const variants = [
  { name: "telefon jasny", viewport: { width: 375, height: 740 }, colorScheme: "light" as const },
  { name: "desktop ciemny", viewport: { width: 1280, height: 800 }, colorScheme: "dark" as const },
];

for (const v of variants) {
  test(`axe WCAG A/AA: strony z sitemap (${v.name})`, async ({ browser, request }) => {
    test.setTimeout(400_000);
    const xml = await (await request.get("/sitemap.xml")).text();
    const paths = [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname))];
    expect(paths.length).toBeGreaterThan(10);
    const context = await browser.newContext({ viewport: v.viewport, colorScheme: v.colorScheme, baseURL: "http://127.0.0.1:3100" });
    const page = await context.newPage();
    const problems: string[] = [];
    for (const path of paths) {
      await page.goto(path, { waitUntil: "load" });
      for (const line of await runAxe(page)) problems.push(`${path}: ${line}`);
    }
    await context.close();
    expect(problems, problems.join("\n")).toEqual([]);
  });
}

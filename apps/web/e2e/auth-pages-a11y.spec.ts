import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

// axe WCAG A/AA na stronach spoza sitemap: logowanie, rejestracja, reset hasła, powitanie, offline i strony prawne.
// Pokazują formularze bez konta (rejestracja i logowanie bez Supabase). Bez sieci i sekretów.
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

type Violation = { id: string; impact: string | null; nodes: { target: unknown[] }[] };

async function runAxe(page: Page): Promise<string[]> {
  await page.evaluate(axeSource);
  const violations = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (c: Document, o: object) => Promise<{ violations: Violation[] }> } }).axe;
    return (await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } })).violations;
  });
  return violations.map((v) => `${v.id} (${v.impact}) ×${v.nodes.length}: ${v.nodes.slice(0, 2).map((n) => String(n.target.join(" "))).join(" ; ")}`);
}

const paths = ["/logowanie", "/logowanie/reset", "/logowanie/nowe-haslo", "/rejestracja", "/witaj", "/offline", "/regulamin", "/prywatnosc", "/zasady-spolecznosci", "/zastrzezenia", "/postanowienie"];
const variants = [
  { name: "telefon jasny", viewport: { width: 375, height: 740 }, colorScheme: "light" as const },
  { name: "desktop ciemny", viewport: { width: 1280, height: 800 }, colorScheme: "dark" as const },
];

for (const v of variants) {
  test(`axe: formularze logowania i strony prawne (${v.name})`, async ({ browser }) => {
    test.setTimeout(120_000);
    const context = await browser.newContext({ viewport: v.viewport, colorScheme: v.colorScheme, baseURL: "http://127.0.0.1:3100" });
    const page = await context.newPage();
    const problems: string[] = [];
    for (const path of paths) {
      const res = await page.goto(path, { waitUntil: "load" });
      if (!res || res.status() >= 400) {
        problems.push(`${path}: status ${res?.status()}`);
        continue;
      }
      for (const line of await runAxe(page)) problems.push(`${path}: ${line}`);
    }
    await context.close();
    expect(problems, problems.join("\n")).toEqual([]);
  });
}

import { expect, test, type APIRequestContext, type Browser, type Page } from "@playwright/test";

// WCAG 1.4.10 (reflow, 320 px) i 1.4.12 (odstępy tekstu) dla wszystkich stron z sitemap.
// Szerokości 768/1280 pokrywa layout.spec.ts — tu tylko 320 × 640.

/** Znane błędy. Wpis MUSI nadal faktycznie wystąpić — gdy błąd naprawiono, test pada z „usuń z KNOWN”. */
type Known = { issue: string; note: string };
// #1006 (nagłówek 815 px na 768) dotyczy 768 px, nie 320 px — tu go nie ma, więc nie jest wpisany.
const KNOWN_REFLOW: Record<string, Known> = {};
const KNOWN_SPACING: Record<string, Known> = {};

const STYLE_1412 = `*{line-height:1.5 !important;letter-spacing:.12em !important;word-spacing:.16em !important}
p{margin-bottom:2em !important}`;

async function sitemapPaths(request: APIRequestContext): Promise<string[]> {
  const res = await request.get("/sitemap.xml");
  expect(res.status()).toBe(200);
  const xml = await res.text();
  return [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname))];
}

/** Poziome przewijanie dokumentu oraz (opcjonalnie) ucięty tekst w blokach z overflow:hidden. */
async function scan(page: Page, clipped: boolean): Promise<string[]> {
  return page.evaluate((checkClipped) => {
    const out: string[] = [];
    const vw = window.innerWidth;
    const sw = document.documentElement.scrollWidth;
    if (sw > vw) {
      const culprits = [...document.querySelectorAll("body *")]
        .filter((el) => el.getBoundingClientRect().right > vw + 1 && !el.closest("[class*='overflow-x'], [tabindex]"))
        .slice(0, 2)
        .map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)}`);
      out.push(`poziome przewijanie: scrollWidth ${sw} > ${vw} (${culprits.join(", ")})`);
    }
    if (checkClipped) {
      for (const el of document.querySelectorAll<HTMLElement>("p, h1, h2, h3, button, a, label")) {
        const cs = getComputedStyle(el);
        if (cs.display === "inline" || cs.overflowY !== "hidden") continue; // tylko bloki, które faktycznie tną
        if (cs.webkitLineClamp !== "none" && cs.webkitLineClamp !== "") continue; // celowe skracanie
        if (el.offsetParent === null) continue; // ukryte
        if (el.clientWidth <= 1 || el.clientHeight <= 1) continue; // sr-only / skip-link: ukryty wizualnie celowo
        if (el.scrollHeight > el.clientHeight + 2)
          out.push(`ucięty tekst: ${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)} "${(el.textContent ?? "").trim().slice(0, 30)}" (${el.scrollHeight} > ${el.clientHeight})`);
        if (out.length >= 4) break;
      }
    }
    return out;
  }, clipped);
}

async function run(browser: Browser, request: APIRequestContext, spacing: boolean, known: Record<string, Known>) {
  const paths = await sitemapPaths(request);
  const context = await browser.newContext({ viewport: { width: 320, height: 640 }, baseURL: "http://127.0.0.1:3100" });
  const page = await context.newPage();
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const path of paths) {
    const res = await page.goto(path, { waitUntil: "load" });
    if (res?.status() !== 200) {
      problems.push(`${path}: status ${res?.status()}`);
      continue;
    }
    if (spacing) await page.addStyleTag({ content: STYLE_1412 });
    const found = await scan(page, spacing);
    const entry = known[path];
    // Wyjątek obejmuje wyłącznie poziome przewijanie; ucięty tekst na tej stronie nadal jest błędem.
    const rest = entry ? found.filter((f) => !f.startsWith("poziome przewijanie")) : found;
    if (entry) {
      seen.add(path);
      if (rest.length === found.length) problems.push(`${path}: usuń z KNOWN — błąd ${entry.issue} już się nie powtarza (${entry.note})`);
    }
    for (const f of rest) problems.push(`${path}: ${f}`);
  }
  for (const p of Object.keys(known)) if (!seen.has(p)) problems.push(`${p}: usuń z KNOWN — strony nie ma już w sitemap`);
  await context.close();
  expect(problems, problems.join("\n")).toEqual([]);
}

test("WCAG 1.4.10: 320 px — żadna strona z sitemap nie przewija się poziomo", async ({ browser, request }) => {
  test.setTimeout(300_000);
  await run(browser, request, false, KNOWN_REFLOW);
});

test("WCAG 1.4.12: odstępy tekstu z CSS z kryterium — brak przewijania poziomego i uciętego tekstu", async ({ browser, request }) => {
  test.setTimeout(300_000);
  await run(browser, request, true, KNOWN_SPACING);
});

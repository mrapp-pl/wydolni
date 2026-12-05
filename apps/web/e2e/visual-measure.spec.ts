import { expect, test } from "@playwright/test";

// Measurement table for the UX team (issue #953). Opt-in, not part of default CI:
//   VISUAL_SET=1 pnpm --filter @wydolni/web e2e visual-measure
// Prints a markdown table (paste into PR bodies and status sections): page height at 390 px,
// links in <main>, links/buttons under 32 px high (fine pointer), horizontal overflow at 320 and 390 px.
// Pages: the direction table in docs/design/ux-kierunek-tresci-archiwum.md §15 + five featured calculators + two guides.
// No new dependencies, nothing is written to the repo.
const PAGES = [
  "/",
  "/poradniki",
  "/kalkulatory",
  "/narzedzia",
  "/slownik",
  "/tempo",
  "/katalog",
  "/plany",
  "/starty",
  "/blog",
  "/poradniki/jak-zaczac-biegac",
  "/poradniki/bieg-tempowy-co-to-jest",
  "/kalkulatory/tempo-czas-dystans",
  "/kalkulatory/prognoza-wyniku",
  "/kalkulatory/tempa-treningowe",
  "/kalkulatory/plan-zeli",
  "/kalkulatory/km-effort-trail",
];

test.skip(!process.env.VISUAL_SET, "measurement table is opt-in (VISUAL_SET=1)");

test("measurement table at 390 and 320 px", async ({ browser }) => {
  test.setTimeout(170_000);
  const rows: string[] = [];
  const failures: string[] = [];
  for (const path of PAGES) {
    const m: Record<number, { height: number; overflow: number; links: number; small: number }> = {};
    for (const width of [390, 320]) {
      const ctx = await browser.newContext({ viewport: { width, height: 844 }, baseURL: "http://127.0.0.1:3100", hasTouch: false });
      const page = await ctx.newPage();
      const res = await page.goto(path, { waitUntil: "load" });
      if (res?.status() !== 200) failures.push(`${path}: status ${res?.status()}`);
      await page.waitForTimeout(250);
      m[width] = await page.evaluate(() => {
        const root = document.querySelector("main") ?? document.body;
        const els = Array.from(root.querySelectorAll<HTMLElement>("a[href], button"));
        const visible = els.filter((e) => {
          const r = e.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== "hidden";
        });
        return {
          height: document.documentElement.scrollHeight,
          overflow: document.documentElement.scrollWidth - window.innerWidth,
          links: root.querySelectorAll("a[href]").length,
          small: visible.filter((e) => e.getBoundingClientRect().height < 32).length,
        };
      });
      await ctx.close();
    }
    const k = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(2)}k` : `${n}`);
    const ov = (n: number) => (n > 1 ? `**+${n}px**` : "none");
    if (m[390].overflow > 1) failures.push(`${path} @390: +${m[390].overflow}px`);
    if (m[320].overflow > 1) failures.push(`${path} @320: +${m[320].overflow}px`);
    rows.push(`| \`${path}\` | ${k(m[390].height)} | ${m[390].links} | ${m[390].small} | ${ov(m[390].overflow)} | ${k(m[320].height)} | ${ov(m[320].overflow)} |`);
  }
  const table = [
    "| Page | 390 px height | links in main (DOM, incl. collapsed) | links/buttons < 32 px | overflow 390 | 320 px height | overflow 320 |",
    "|---|---|---|---|---|---|---|",
    ...rows,
  ].join("\n");
  console.log(`\n${table}\n`);
  expect(failures, failures.join("\n")).toEqual([]);
});

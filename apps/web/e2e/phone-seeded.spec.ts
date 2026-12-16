import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { buildPanelSeed } from "./fixtures/panel-seed";

// Phone app screens with data, via Expo web (decisions 73/88: the cloud cannot run the native app).
// Opt-in, needs the Expo dev server running (file watching is off with CI=1, so restart it after edits):
//   cd apps/mobile && CI=1 BROWSER=none npx expo start --web --port 8098
//   PHONE_URL=http://127.0.0.1:8098 pnpm --filter @wydolni/web e2e phone-seeded
// The phone app keeps its local data under the same keys as the web panel, so the web seed works unchanged.
// FONT_SCALE=2 emulates the system "larger text" setting (#1746): every rendered fontSize and lineHeight is
// multiplied, boxes are not. Shots go to apps/web/test-results/phone-seeded/ (git-ignored).
const URL = process.env.PHONE_URL;
const SCALE = Number(process.env.FONT_SCALE ?? "1");
const OUT = join(process.cwd(), "test-results", "phone-seeded");
const SCREENS = [
  { id: "dzis", path: "/" },
  { id: "jedzenie", path: "/zywienie" },
  { id: "kalendarz", path: "/kalendarz" },
  { id: "trendy", path: "/trendy" },
];
const VARIANTS = [
  { id: "390", w: 390, h: 844, scheme: "light" as const },
  { id: "390-dark", w: 390, h: 844, scheme: "dark" as const },
  { id: "320", w: 320, h: 700, scheme: "light" as const },
];

test.skip(!URL, "phone screenshots are opt-in (PHONE_URL=<Expo web dev server>)");

async function seed(page: Page, scale: number): Promise<void> {
  const entries = await buildPanelSeed();
  await page.addInitScript(
    ({ entries, scale }) => {
      if (!localStorage.getItem("wydolni.e2e.seeded")) {
        for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
        localStorage.setItem("wydolni.e2e.seeded", "1");
      }
      if (scale === 1) return;
      const grow = (el: Element) => {
        if (!(el instanceof HTMLElement) || el.dataset.fs) return;
        const cs = getComputedStyle(el);
        const fs = parseFloat(cs.fontSize);
        if (!fs) return;
        el.dataset.fs = "1";
        el.style.fontSize = `${fs * scale}px`;
        const lh = parseFloat(cs.lineHeight);
        if (lh) el.style.lineHeight = `${lh * scale}px`;
      };
      new MutationObserver(() => document.querySelectorAll("body *").forEach(grow)).observe(document, { childList: true, subtree: true });
    },
    { entries, scale },
  );
}

for (const v of VARIANTS) {
  test(`phone screens with data: ${v.id}${SCALE !== 1 ? ` at ${SCALE * 100}% text` : ""}`, async ({ browser }) => {
    test.setTimeout(180_000);
    mkdirSync(OUT, { recursive: true });
    const ctx = await browser.newContext({ viewport: { width: v.w, height: v.h }, colorScheme: v.scheme, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await seed(page, SCALE);
    const problems: string[] = [];
    for (const s of SCREENS) {
      await page.goto(`${URL}${s.path}`, { waitUntil: "load" });
      await page.waitForTimeout(5000); // dev bundles per route + local data load
      const m = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - innerWidth,
        nodes: document.querySelectorAll("#root *").length,
        small: [...document.querySelectorAll<HTMLElement>("[role=button],a,button,[role=link],[role=switch],[role=checkbox],[role=tab]")]
          .filter((e) => {
            const r = e.getBoundingClientRect();
            return r.width > 0 && r.height > 0 && e.closest("[role=tablist], nav") === null && (r.height < 44 || r.width < 44);
          })
          .map((e) => (e.getAttribute("aria-label") ?? e.textContent ?? "").trim().slice(0, 30)),
      }));
      // A screen with data renders well over a hundred nodes; a blank screen (#2142) is the tab bar alone.
      if (m.nodes < 100) problems.push(`${s.path}: screen is blank (${m.nodes} nodes)`);
      if (m.overflow > 1) problems.push(`${s.path} @${v.w}: horizontal overflow +${m.overflow}px`);
      if (m.small.length) problems.push(`${s.path} @${v.w}: targets under 44 px: ${m.small.join(", ")}`);
      await page.screenshot({ path: join(OUT, `${s.id}--${v.id}${SCALE !== 1 ? `-x${SCALE}` : ""}.png`) });
    }
    await ctx.close();
    expect(problems, problems.join("\n")).toEqual([]);
  });
}

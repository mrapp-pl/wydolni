import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { seedPanel } from "./fixtures/panel-seed";

// Panel screens with data (#1145, decision 73). A fresh browser only shows the first-run card on /app, so panel PRs
// could not show their real layout. `seedPanel` writes three weeks of invented sample data into the test browser's
// localStorage (local mode: no account, no secrets, no Supabase).
//
// Always on (every default e2e run): one smoke test that the seeded home renders with data and without the first-run card.
// Opt-in screenshots + baseline table:  VISUAL_SET=1 pnpm --filter @wydolni/web e2e panel-seeded
//   - PNGs to apps/web/test-results/panel-seeded/<screen>--<variant>.png (git-ignored, attach to PRs by hand)
//   - prints a markdown table at 390 px: page height, cards and interactive elements above the fold, small targets,
//     horizontal overflow at 390 and 320 px.
const SCREENS = [
  { id: "pulpit", path: "/app" },
  { id: "plan", path: "/app/plan" },
  { id: "tydzien", path: "/app/tydzien" },
  { id: "zywienie", path: "/app/zywienie" },
  { id: "dziennik", path: "/app/dziennik" },
  { id: "trendy", path: "/app/trendy" },
  { id: "cele", path: "/app/cele" },
] as const;

const VARIANTS = [
  { id: "390", scheme: "light" as const, width: 390, height: 844, mobile: true },
  { id: "390-dark", scheme: "dark" as const, width: 390, height: 844, mobile: true },
  { id: "320", scheme: "light" as const, width: 320, height: 700, mobile: true },
  { id: "desktop", scheme: "light" as const, width: 1280, height: 800, mobile: false },
  { id: "desktop-dark", scheme: "dark" as const, width: 1280, height: 800, mobile: false },
];

const OUT = join(process.cwd(), "test-results", "panel-seeded");
const BASE = "http://127.0.0.1:3100";

async function settle(page: Page): Promise<void> {
  await page.waitForLoadState("networkidle").catch(() => undefined);
  // Panel screens load from the device store after hydration; wait until the skeleton is gone.
  await page.locator("[aria-busy='true']").first().waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined);
  await page.waitForTimeout(400);
}

interface Measure {
  height: number;
  cardsAbove: number;
  cardsTotal: number;
  actionsAbove: number;
  small: number;
  overflow: number;
}

/** Same rules as visual-measure.spec.ts, plus top-level cards (`rounded-card`) above the fold. */
function measure(page: Page): Promise<Measure> {
  return page.evaluate(() => {
    const main = document.querySelector("main") ?? document.body;
    const fixedBottom = [...document.querySelectorAll<HTMLElement>("nav")].find((n) => {
      const cs = getComputedStyle(n);
      return cs.display !== "none" && cs.position === "fixed" && cs.bottom === "0px";
    });
    const fold = window.innerHeight - (fixedBottom?.getBoundingClientRect().height ?? 0);
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
    };
    const cards = [...main.querySelectorAll<HTMLElement>(".rounded-card")].filter(
      (el) => visible(el) && !el.parentElement?.closest(".rounded-card"),
    );
    const actions = [...main.querySelectorAll<HTMLElement>("a[href], button, summary, input, select, textarea")].filter(visible);
    return {
      height: document.documentElement.scrollHeight,
      cardsAbove: cards.filter((el) => el.getBoundingClientRect().top < fold).length,
      cardsTotal: cards.length,
      actionsAbove: actions.filter((el) => el.getBoundingClientRect().top < fold).length,
      small: actions.filter((el) => {
        const r = el.getBoundingClientRect();
        // inline text links inside sentences are exempt (WCAG 2.5.8 exception), as in visual-measure
        if (el.tagName === "A" && getComputedStyle(el).display === "inline") return false;
        return r.height < 44 && !(el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio"));
      }).length,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
}

/** Pins the fixed bottom nav to the page end so full-page shots do not show it floating mid-page. */
async function pinBottomNav(page: Page): Promise<void> {
  await page.evaluate(() => {
    for (const nav of document.querySelectorAll<HTMLElement>("nav")) {
      const cs = getComputedStyle(nav);
      if (cs.display === "none" || cs.position !== "fixed" || cs.bottom !== "0px") continue;
      const h = nav.getBoundingClientRect().height;
      nav.style.cssText += `;position:absolute !important;bottom:auto !important;top:${document.documentElement.scrollHeight - h}px !important`;
    }
  });
}

test("seeded panel home shows today's data, not the first-run card", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, baseURL: BASE });
  const page = await ctx.newPage();
  await seedPanel(page);
  await page.goto("/app");
  await settle(page);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // The seed has a plan, meals and consents: the home shows the Today card and no first-run steps.
  await expect(page.getByRole("heading", { level: 2, name: "Dziś", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Włącz moduł/ })).toHaveCount(0);
  const m = await measure(page);
  expect(m.cardsTotal, "seeded home renders cards").toBeGreaterThan(2);
  expect(m.overflow, "horizontal overflow at 390 px").toBeLessThanOrEqual(1);
  await ctx.close();
});

test.describe("opt-in: seeded panel screenshots and baseline", () => {
  test.skip(!process.env.VISUAL_SET, "screenshots and the baseline table are opt-in (VISUAL_SET=1)");

  for (const v of VARIANTS) {
    test(`seeded panel: ${v.id}`, async ({ browser }) => {
      test.setTimeout(120_000);
      mkdirSync(OUT, { recursive: true });
      const ctx = await browser.newContext({
        colorScheme: v.scheme,
        viewport: { width: v.width, height: v.height },
        hasTouch: v.mobile,
        baseURL: BASE,
      });
      const page = await ctx.newPage();
      await seedPanel(page);
      const problems: string[] = [];
      for (const s of SCREENS) {
        const res = await page.goto(s.path, { waitUntil: "load" });
        if (res?.status() !== 200) {
          problems.push(`${s.path}: status ${res?.status()}`);
          continue;
        }
        await settle(page);
        const m = await measure(page);
        if (m.overflow > 1) problems.push(`${s.path} @${v.width}: horizontal overflow +${m.overflow}px`);
        await pinBottomNav(page);
        await page.screenshot({ path: join(OUT, `${s.id}--${v.id}.png`), fullPage: true });
      }
      await ctx.close();
      expect(problems, problems.join("\n")).toEqual([]);
    });
  }

  test("seeded panel: baseline table at 390 px", async ({ browser }) => {
    test.setTimeout(120_000);
    const rows: string[] = [];
    for (const s of SCREENS) {
      const at: Record<number, Measure> = {};
      for (const width of [390, 320]) {
        const ctx = await browser.newContext({ viewport: { width, height: 844 }, hasTouch: true, baseURL: BASE });
        const page = await ctx.newPage();
        await seedPanel(page);
        await page.goto(s.path, { waitUntil: "load" });
        await settle(page);
        at[width] = await measure(page);
        await ctx.close();
      }
      const m = at[390]!;
      rows.push(
        `| \`${s.path}\` | ${m.height} | ${m.cardsAbove} / ${m.cardsTotal} | ${m.actionsAbove} | ${m.small} | ${m.overflow > 1 ? `+${m.overflow}` : "ok"} | ${at[320]!.overflow > 1 ? `+${at[320]!.overflow}` : "ok"} |`,
      );
    }
    console.log(
      [
        "| Screen (seeded) | Height 390 px | Cards above fold / total | Actions above fold | Targets < 44 px | Overflow 390 | Overflow 320 |",
        "|---|---|---|---|---|---|---|",
        ...rows,
      ].join("\n"),
    );
  });
});

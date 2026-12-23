import { writeFileSync } from "node:fs";
import { todayLocal } from "@wydolni/core/calendar";
import { ACCEPTANCE_DOCUMENTS, RECORDED_DOCUMENTS } from "@wydolni/core/legal-documents";
import { test } from "@playwright/test";
import { base, CONFIGURED, signIn, stamp, SUPABASE, type Db } from "./fixtures/fake-supabase";
import { startFakeSupabaseServer } from "./fixtures/fake-supabase-server";
import { buildYearRows } from "./fixtures/year-seed";

// Speed of the signed-in panel with a year of invented data, on a slowed processor and network. Opt-in:
//   PANEL_SPEED=1 [PANEL_SPEED_OUT=file.json] pnpm --filter @wydolni/web e2e panel-speed
// Needs the build with the dummy Supabase URL (fixtures/fake-supabase.ts). Prints one markdown row per screen:
// useful content = the screen's data is on the page and no loading placeholder is left in <main>.
const USER = "00000000-0000-4000-8000-0000000000b1";
const COACH = "00000000-0000-4000-8000-0000000000c0";
const RUNS = Number(process.env.PANEL_SPEED_RUNS ?? 3);

const SCREENS: { name: string; path: string; as: string; ready: RegExp }[] = [
  { name: "Today", path: "/app", as: USER, ready: /Bieg |Trucht|Wybieganie|Dzień wolny|Dziś/ },
  { name: "Food", path: "/app/zywienie", as: USER, ready: /Owsianka z bananem/ },
  { name: "Journal", path: "/app/dziennik", as: USER, ready: /Tempo nad rzeką/ },
  { name: "Trends", path: "/app/trendy", as: USER, ready: /kg/ },
  { name: "Calendar", path: "/app/zywienie/kalendarz", as: USER, ready: /kcal/ },
  { name: "Coach hub", path: `/app/trener/podopieczni/${USER}`, as: COACH, ready: /Tempo nad rzeką/ },
];

test.skip(!CONFIGURED || !process.env.PANEL_SPEED, "speed measurement is opt-in (PANEL_SPEED=1, dummy Supabase build)");
test.use({ viewport: { width: 390, height: 844 } });

const median = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;

async function seed(today: string): Promise<Db> {
  return {
    ...(await buildYearRows(USER, today)),
    profiles: [
      { id: USER, display_name: "Ola", birth_year: 1990, height_cm: 168, age_confirmed_at: stamp, user_type: "both", modules: ["running", "nutrition"] },
      { id: COACH, display_name: "Trener", birth_year: 1985, age_confirmed_at: stamp, user_type: "runner", modules: ["running"] },
    ],
    athlete_zones: [{ ...base("z1"), user_id: USER, valid_from: "2025-01-01", source: "manual", max_hr: 190, hr_rest: 50, lthr: 168 }],
    coach_links: [{ ...base("l1"), coach_id: COACH, athlete_id: USER, status: "active", permissions: ["activities", "plan_read", "plan_write", "zones_read", "wellness_read", "nutrition_read"] }],
    legal_events: [...new Map([...ACCEPTANCE_DOCUMENTS, ...RECORDED_DOCUMENTS].map((d) => [d.id, d])).values()].map((d, i) => ({
      ...base(`le${i}`), event_type: "document_accepted", document: d.id, document_version: d.version, document_hash: d.sha256,
    })),
    consents: ["health_data", "nutrition_data"].map((purpose, i) => ({ ...base(`c${i}`), user_id: USER, purpose, granted: true, document_version: "1", text_hash: "x", channel: "web" })),
  };
}

test("panel speed with a year of data", async ({ browser }) => {
  test.setTimeout(30 * 60_000);
  const server = await startFakeSupabaseServer(await seed(todayLocal()), USER);
  const only = process.env.PANEL_SPEED_ONLY;
  const report: Record<string, unknown>[] = [];
  try {
    for (const screen of SCREENS.filter((s) => !only || only.split(",").includes(s.name))) {
      const runs: { ready: number; settled: number; cls: number; jsKb: number; requests: number; dataKb: number; repeated: string[] }[] = [];
      for (let i = 0; i < RUNS; i++) {
        const context = await browser.newContext({ viewport: { width: 390, height: 844 }, baseURL: "http://127.0.0.1:3100", serviceWorkers: "block" });
        await signIn(context, screen.as, ["running", "nutrition"]);
        await context.addInitScript(() => {
          const w = window as unknown as { __cls: number };
          w.__cls = 0;
          new PerformanceObserver((list) => {
            for (const e of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!e.hadRecentInput) w.__cls += e.value;
          }).observe({ type: "layout-shift", buffered: true });
        });
        const page = await context.newPage();
        const cdp = await context.newCDPSession(page);
        await cdp.send("Network.enable");
        await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
        const urls = new Map<string, { url: string; js: boolean }>();
        const data: string[] = [];
        let js = 0;
        let dataBytes = 0;
        const open = new Set<string>();
        const start = Date.now();
        let lastData = 0;
        let lastEnd = Date.now();
        cdp.on("Network.responseReceived", (e) => urls.set(e.requestId, { url: e.response.url, js: /javascript/.test(e.response.mimeType) }));
        const closed = (id: string) => {
          open.delete(id);
          lastEnd = Date.now();
        };
        cdp.on("Network.loadingFailed", (e) => closed(e.requestId));
        cdp.on("Network.requestWillBeSent", (e) => {
          open.add(e.requestId);
          if (e.request.url.startsWith(SUPABASE) && e.request.method !== "OPTIONS") data.push(e.request.url.replace(`${SUPABASE}/rest/v1/`, ""));
        });
        cdp.on("Network.loadingFinished", (e) => {
          closed(e.requestId);
          const r = urls.get(e.requestId);
          if (r?.js) js += e.encodedDataLength;
          if (r?.url.startsWith(SUPABASE)) {
            dataBytes += e.encodedDataLength;
            lastData = Date.now() - start;
          }
        });
        await page.goto(screen.path, { waitUntil: "commit" });
        await page.waitForFunction(
          ({ source }) => {
            const main = document.querySelector("main");
            return !!main && !main.querySelector('[aria-busy="true"]') && new RegExp(source).test(main.innerText);
          },
          { source: screen.ready.source },
          { timeout: 180_000, polling: 100 },
        );
        const ready = Date.now() - start;
        // Quiet = nothing in flight for two seconds; the last data answer is the moment the screen stops changing.
        const limit = Date.now() + 240_000;
        while ((open.size > 0 || Date.now() - lastEnd < 2000) && Date.now() < limit) await page.waitForTimeout(100);
        const settled = Math.max(ready, lastData);
        const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
        const counts = new Map<string, number>();
        for (const u of data) counts.set(u, (counts.get(u) ?? 0) + 1);
        const repeated = [...counts].filter(([, n]) => n > 1).map(([u, n]) => `${n}x ${decodeURIComponent(u).slice(0, 110)}`);
        runs.push({ ready, settled, cls, jsKb: js / 1024, requests: data.length, dataKb: dataBytes / 1024, repeated });
        if (i === 0 && process.env.PANEL_SPEED_SHOTS) await page.screenshot({ path: `${process.env.PANEL_SPEED_SHOTS}/${screen.name.replace(" ", "-")}.png`, fullPage: true });
        if (i === 0) report.push({ screen: screen.name, tables: data.map((u) => u.replace(/\?.*/, "")).join(" "), repeated });
        await context.close();
      }
      const row = {
        ready: Math.round(median(runs.map((r) => r.ready))),
        settled: Math.round(median(runs.map((r) => r.settled))),
        cls: Number(median(runs.map((r) => r.cls)).toFixed(3)),
        jsKb: Math.round(median(runs.map((r) => r.jsKb))),
        requests: median(runs.map((r) => r.requests)),
        dataKb: Math.round(median(runs.map((r) => r.dataKb))),
      };
      Object.assign(report[report.length - 1]!, row);
      console.log(`| ${screen.name} | ${(row.ready / 1000).toFixed(1)} s | ${(row.settled / 1000).toFixed(1)} s | ${row.cls} | ${row.jsKb} KB | ${row.requests} | ${row.dataKb} KB |`);
    }
  } finally {
    if (process.env.PANEL_SPEED_OUT) writeFileSync(process.env.PANEL_SPEED_OUT, JSON.stringify(report, null, 2));
    server.closeAllConnections();
    server.close();
  }
});

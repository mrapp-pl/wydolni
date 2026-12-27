import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { addDays, todayLocal } from "@wydolni/core/calendar";
import { ACCEPTANCE_DOCUMENTS, RECORDED_DOCUMENTS } from "@wydolni/core/legal-documents";
import { expect, test, type Page } from "@playwright/test";
import { base, CONFIGURED, installFakeSupabase, signIn, stamp, SUPABASE, type Db, type Write } from "./fixtures/fake-supabase";

// Lab results and zones entered by a coach: the separate consent in the athlete's settings (off by default), the
// "Strefy" section of the athlete's hub and the coach's version in the athlete's profile history (with removal).
// Fake Supabase as in coach-hub.spec.ts plus NEXT_PUBLIC_COACH_INVITES_ENABLED=true; skips without that build.
// RLS and the RPCs are covered by pgTAP (19_coach_zones_write). Invented names and numbers only.
// Screenshots (light, dark; 390 px and 1280 px, 2x) go to ZONES_SHOTS_DIR when it is set.
const SHOTS_DIR = process.env.ZONES_SHOTS_DIR ?? "";
const COACH = "00000000-0000-4000-8000-0000000000c0";
const ANNA = "00000000-0000-4000-8000-0000000000a1";

test.skip(!CONFIGURED || process.env.NEXT_PUBLIC_COACH_INVITES_ENABLED !== "true", "needs the web build with the dummy Supabase URL and the invite flag");
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

const zones = (id: string, author: string, validFrom: string, over: Record<string, unknown>) => ({
  ...base(id), user_id: ANNA, created_by: author, valid_from: validFrom, source: "manual", hr_max: null, hr_rest: null, lthr: null, lt1_hr: null, lt2_hr: null,
  lt1_pace_s_per_km: null, lt2_pace_s_per_km: null, threshold_power: null, hr_zones: null, pace_zones: { basis: { kind: "10k", timeSeconds: 2550 }, t10k: 255 }, note: null, race_result_id: null, ...over,
});

function seed(today: string, permissions: string[]): Db {
  return {
    coach_links: [
      { ...base("l1"), coach_id: COACH, athlete_id: ANNA, status: "active", direction: "athlete_invites_coach", invited_email: "trener@example.test", permissions, accepted_at: stamp, expires_at: "2099-12-27T10:00:00.000Z", revoked_at: null },
    ],
    profiles: [
      { id: COACH, display_name: "Marek Trener", birth_year: 1985, age_confirmed_at: stamp, user_type: "coach", modules: ["running", "coach"] },
      { id: ANNA, display_name: "Anna Kowalska", birth_year: 1992, height_cm: 168, level: "B", age_confirmed_at: stamp, user_type: "runner", modules: ["running"] },
    ],
    athlete_zones: [
      zones("z1", ANNA, addDays(today, -90), { hr_max: 186 }),
      zones("z2", COACH, addDays(today, -7), { source: "lab_test", hr_max: 188, lthr: 171, lt1_hr: 152, lt2_hr: 172, lt2_pace_s_per_km: 235 }),
    ],
    legal_events: [...new Map([...ACCEPTANCE_DOCUMENTS, ...RECORDED_DOCUMENTS].map((d) => [d.id, d])).values()].map((d, i) => ({
      ...base(`le${i}`), event_type: "document_accepted", document: d.id, document_version: d.version, document_hash: d.sha256,
    })),
    consents: [{ ...base("c1"), user_id: ANNA, purpose: "health_data", granted: true, document_version: "1", text_hash: "x", channel: "web" }],
  };
}

async function shot(page: Page, name: string, selector?: string): Promise<void> {
  if (!SHOTS_DIR) return;
  mkdirSync(SHOTS_DIR, { recursive: true });
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await page.waitForTimeout(350);
      const path = join(SHOTS_DIR, `${name}--${width}-${colorScheme}.png`);
      const style = ".fixed.bottom-0 { visibility: hidden !important; }";
      if (selector) await page.locator(selector).screenshot({ path, style: `${style} header { visibility: hidden !important; }` });
      else await page.screenshot({ path, fullPage: true, style });
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "light" });
}

async function noHorizontalScroll(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
}

test("athlete: the coach's zone writing is a separate consent in settings and can be turned off", async ({ page, context }) => {
  test.setTimeout(90_000);
  const db = seed(todayLocal(), ["activities", "plan_read", "zones_read"]);
  await installFakeSupabase(context, db, [], ANNA);
  const calls: { fn: string; body: Record<string, unknown> }[] = [];
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  await context.route(`${SUPABASE}/rest/v1/rpc/**`, async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const fn = new URL(req.url()).pathname.split("/").at(-1)!;
    calls.push({ fn, body: req.postDataJSON() as Record<string, unknown> });
    const link = db.coach_links![0]!;
    if (fn === "allow_coach_zones_write") link.permissions = [...(link.permissions as string[]), "zones_write"];
    if (fn === "withdraw_coach_zones_write") link.permissions = (link.permissions as string[]).filter((p) => p !== "zones_write");
    return route.fulfill({ status: 200, headers: { ...cors, "content-type": "application/json" }, body: "null" });
  });
  await signIn(context, ANNA, ["running"]);
  await page.goto("/app/ustawienia");
  const card = page.locator('[aria-labelledby="settings-coach"]');
  await expect(card.getByText("Trener widzi Twoje strefy, ale ich nie wpisuje.")).toBeVisible();
  const optIn = card.getByRole("checkbox", { name: "Wpisywanie wyników badań i stref", exact: true });
  await expect(optIn).not.toBeChecked();
  await noHorizontalScroll(page);
  await shot(page, "01-settings-off", '[aria-labelledby="settings-coach"]');

  await optIn.check();
  await expect(card.getByText(/Osobno pozwalam temu trenerowi/)).toBeVisible();
  await shot(page, "02-invite-with-zones", '[aria-labelledby="settings-coach"]');
  await optIn.uncheck();

  await card.getByRole("button", { name: /Pozwól wpisywać strefy/ }).click();
  await card.getByRole("checkbox", { name: "Wyrażam zgodę na wpisywanie wyników badań i stref" }).check();
  await noHorizontalScroll(page);
  await shot(page, "03-settings-consent", '[aria-labelledby="settings-coach"]');
  await card.getByRole("button", { name: "Zapisz zgodę" }).click();
  await expect(card.getByText("Trener może wpisywać wyniki badań i strefy.", { exact: true })).toBeVisible();
  await shot(page, "04-settings-on", '[aria-labelledby="settings-coach"]');
  await card.getByRole("button", { name: /Wyłącz wpisywanie stref/ }).click();
  await expect(card.getByText("Trener widzi Twoje strefy, ale ich nie wpisuje.")).toBeVisible();
  expect(calls.filter((c) => c.fn.endsWith("zones_write")).map((c) => c.fn)).toEqual(["allow_coach_zones_write", "withdraw_coach_zones_write"]);
  expect(calls.find((c) => c.fn === "allow_coach_zones_write")?.body.p_consent_version).toBe("ZGODA-TRENER-STREFY@0.1-beta");
});

test("coach: zones in force and the history, read-only without the separate permission", async ({ page, context }) => {
  test.setTimeout(90_000);
  await installFakeSupabase(context, seed(todayLocal(), ["activities", "plan_read", "zones_read"]), [], COACH);
  await signIn(context, COACH, ["running", "coach"]);
  await page.goto(`/app/trener/podopieczni/${ANNA}?sekcja=strefy`);
  await expect(page.getByRole("heading", { name: "Strefy i wyniki badań" })).toBeVisible();
  await expect(page.getByText("od trenera")).toHaveCount(1);
  await expect(page.getByText(/Masz podgląd stref/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Usuń/ })).toHaveCount(0);
  await noHorizontalScroll(page);
  await shot(page, "05-hub-zones-readonly");
});

test("coach: adds lab results and zones copied from the report", async ({ page, context }) => {
  test.setTimeout(90_000);
  const today = todayLocal();
  const db = seed(today, ["activities", "plan_read", "zones_read", "zones_write"]);
  db.athlete_zones = db.athlete_zones!.filter((r) => r.id === "z1");
  const writes: Write[] = [];
  await installFakeSupabase(context, db, writes, COACH);
  // The database copies the athlete's base result into the coach's version (guard_coach_zones_insert); so does this.
  const sent: Record<string, unknown>[] = [];
  await context.route(`${SUPABASE}/rest/v1/athlete_zones*`, async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    const body = route.request().postDataJSON() as Record<string, unknown>;
    sent.push(body);
    return route.fallback({ postData: { ...body, pace_zones: db.athlete_zones![0]!.pace_zones } });
  });
  await signIn(context, COACH, ["running", "coach"]);
  await page.goto(`/app/trener/podopieczni/${ANNA}?sekcja=strefy`);
  await page.getByText("Mam wyniki badania (LT1, LT2, strefy)").click();
  for (const [label, value] of [["HRmax", "188"], ["LT1 z badania", "152"], ["LT2 z badania", "172"], ["Tempo na LT2", "3:55"], ["Obowiązuje od", addDays(today, -7)],
    ["Strefa 1 od", "110"], ["Strefa 1 do", "138"], ["Strefa 2 do", "152"], ["Strefa 3 do", "163"], ["Strefa 4 do", "174"], ["Strefa 5 do", "188"]] as const) await page.getByLabel(label).fill(value);
  await noHorizontalScroll(page);
  await shot(page, "07-hub-zones-form");
  await page.getByRole("button", { name: "Dodaj wersję" }).click();
  await expect(page.getByText(/Dodano nową wersję/)).toBeVisible();
  await expect(page.getByText("od trenera", { exact: true })).toBeVisible();
  const zoneWrites = writes.filter((w) => w.table === "athlete_zones");
  expect(zoneWrites.map((w) => w.method)).toEqual(["POST"]);
  expect(sent[0]).toMatchObject({ user_id: ANNA, created_by: COACH, hr_max: 188, source: "lab_test" });
  expect(sent[0]).not.toHaveProperty("pace_zones");
  await expect(page.getByText("Bez temp:")).toHaveCount(0);
  await noHorizontalScroll(page);
  await shot(page, "08-hub-zones-saved");
});

test("athlete: a version from the coach is marked in the profile history and can be removed", async ({ page, context }) => {
  test.setTimeout(90_000);
  const db = seed(todayLocal(), ["zones_read", "zones_write"]);
  await installFakeSupabase(context, db, [], ANNA);
  await signIn(context, ANNA, ["running"]);
  await page.goto("/app/profil");
  await expect(page.getByText("od trenera")).toBeVisible();
  await noHorizontalScroll(page);
  await shot(page, "06-profile-history");
  await page.getByRole("button", { name: /Usuń wersję od trenera/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Usuń" }).click();
  await expect(page.getByText("Usunięto wersję od trenera.")).toBeVisible();
  await expect(page.getByText("od trenera", { exact: true })).toHaveCount(0);
  expect(db.athlete_zones!.map((r) => r.id)).toEqual(["z1"]);
});

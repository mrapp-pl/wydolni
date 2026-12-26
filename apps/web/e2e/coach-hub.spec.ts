import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { addDays, formatDayLabel, startOfWeek, todayLocal } from "@wydolni/core/calendar";
import { ACCEPTANCE_DOCUMENTS, RECORDED_DOCUMENTS } from "@wydolni/core/legal-documents";
import { catalogUnitId } from "@wydolni/data/plan";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { buildAthleteRows } from "./fixtures/coach-seed";
import { base, CONFIGURED, installFakeSupabase, signIn, stamp, type Db, type Write } from "./fixtures/fake-supabase";

// Coaching an athlete (owner decision 21.12.2026, full scope incl. nutrition after consent): a coach WITHOUT the coach
// module (only an active link) finds "Podopieczni" in the menu, opens the athlete's hub (activities, analysis, plan
// with a coach note, health, nutrition, strength), comments on an activity with a link; the athlete sees the note on
// the plan and the comment under the activity. Fake Supabase as in strength-coach.spec.ts (skips without that build).
// Screenshots (light, dark; 390 px and 1280 px) go to COACH_SHOTS_DIR when it is set.
const SHOTS_DIR = process.env.COACH_SHOTS_DIR ?? "";

const COACH = "00000000-0000-4000-8000-0000000000c0";
const ANNA = "00000000-0000-4000-8000-0000000000a1";
const BARTEK = "00000000-0000-4000-8000-0000000000a2";

test.skip(!CONFIGURED, "needs the web build with the dummy Supabase URL (see fixtures/fake-supabase.ts)");
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });

const FULL = ["activities", "plan_read", "plan_write", "zones_read", "races_read", "wellness_read", "strength_read", "strength_write", "nutrition_read"];

async function seed(today: string): Promise<Db> {
  const anna = await buildAthleteRows(ANNA, today);
  const newest = [...(anna.activities ?? [])].sort((a, b) => String(b.started_at).localeCompare(String(a.started_at)))[0]!;
  return {
    ...anna,
    coach_links: [
      { ...base("l1"), coach_id: COACH, athlete_id: ANNA, status: "active", permissions: FULL },
      { ...base("l2"), coach_id: COACH, athlete_id: BARTEK, status: "active", permissions: ["activities", "plan_read"] },
    ],
    profiles: [
      { id: COACH, display_name: "Trener", birth_year: 1985, age_confirmed_at: stamp, user_type: "runner", modules: ["running"] },
      { id: ANNA, display_name: "Anna Kowalska", birth_year: 1992, height_cm: 168, age_confirmed_at: stamp, user_type: "both", modules: ["running", "nutrition"] },
      { id: BARTEK, display_name: "Bartek Nowak" },
    ],
    legal_events: [...new Map([...ACCEPTANCE_DOCUMENTS, ...RECORDED_DOCUMENTS].map((d) => [d.id, d])).values()].map((d, i) => ({
      ...base(`le${i}`), event_type: "document_accepted", document: d.id, document_version: d.version, document_hash: d.sha256,
    })),
    consents: ["health_data", "nutrition_data"].map((purpose, i) => ({ ...base(`c${i}`), user_id: ANNA, purpose, granted: true, document_version: "1", text_hash: "x", channel: "web" })),
    comments: [
      { ...base("m1"), created_at: `${addDays(today, -1)}T18:00:00.000Z`, author_id: ANNA, activity_id: newest.id, post_id: null, parent_id: null, body: "Czy to tempo było OK? Na końcu łydka.", status: "visible", edited_at: null },
    ],
  };
}

async function shot(page: Page, name: string): Promise<void> {
  if (!SHOTS_DIR) return;
  mkdirSync(SHOTS_DIR, { recursive: true });
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.waitForTimeout(350);
      await page.screenshot({ path: join(SHOTS_DIR, `${name}--${width}${scheme === "dark" ? "-dark" : ""}.png`), fullPage: true });
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "light" });
}

async function noHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

async function openAsAthlete(browser: Browser, db: Db): Promise<{ page: Page; close: () => Promise<void> }> {
  const context = await browser.newContext({ baseURL: "http://127.0.0.1:3100", viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await installFakeSupabase(context, db, [], ANNA);
  await signIn(context, ANNA, ["running", "nutrition"]);
  const page = await context.newPage();
  return { page, close: () => context.close() };
}

test("coach: menu → athletes → hub sections → note on the plan → comment; the athlete sees both", async ({ page, context, browser }) => {
  test.setTimeout(120_000);
  const today = todayLocal();
  const db = await seed(today);
  const writes: Write[] = [];
  await installFakeSupabase(context, db, writes, COACH);
  // No coach module: the menu entry comes from the active link alone.
  await signIn(context, COACH, ["running"]);

  // "Więcej" on the phone lists "Podopieczni" (not the owner-only AI cards).
  await page.goto("/app/wiecej");
  const athletesEntry = page.getByRole("link", { name: /Podopieczni/ });
  await expect(athletesEntry.first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Karty podopiecznych/ })).toHaveCount(0);
  await athletesEntry.first().click();
  await expect(page).toHaveURL(/\/app\/trener\/podopieczni$/);

  // List: every active link with what it shares.
  const list = page.getByRole("list", { name: "Lista podopiecznych" });
  const anna = list.getByRole("listitem").filter({ hasText: "Anna Kowalska" });
  for (const area of ["Treningi", "Plan", "Starty", "Zdrowie", "Dieta", "Siłownia"]) await expect(anna.getByText(area, { exact: true })).toBeVisible();
  const bartek = list.getByRole("listitem").filter({ hasText: "Bartek Nowak" });
  await expect(bartek.getByText("Treningi", { exact: true })).toBeVisible();
  await expect(bartek.getByText("Zdrowie", { exact: true })).toHaveCount(0);
  await noHorizontalScroll(page);
  await shot(page, "01-athletes-list");

  // Hub → Treningi (newest first, with the athlete's new comment counted).
  await page.getByRole("link", { name: "Otwórz: Anna Kowalska" }).click();
  const nav = page.getByRole("navigation", { name: "Sekcje podopiecznego" });
  await expect(nav.getByRole("link")).toHaveCount(8);
  await expect(page.getByRole("heading", { name: "Treningi" })).toBeVisible();
  await expect(page.getByRole("link", { name: /1 nowy komentarz/ })).toBeVisible();
  await noHorizontalScroll(page);
  await shot(page, "02-hub-activities");

  // Activity detail read-only + thread.
  await page.getByRole("link", { name: /Tempo nad rzeką/ }).first().click();
  await expect(page.getByRole("heading", { name: "Rozmowa z podopiecznym" })).toBeVisible();
  await expect(page.getByText("Czy to tempo było OK? Na końcu łydka.")).toBeVisible();
  await expect(page.getByText("Nowy", { exact: true })).toHaveCount(1);
  await expect(page.getByText("Ostatnie 2 km ciężko, lekki ból łydki.")).toBeVisible();
  // No editing or deleting the athlete's activity.
  await expect(page.getByRole("button", { name: "Usuń trening" })).toHaveCount(0);
  await expect(page.getByLabel("Notatka", { exact: true })).toHaveCount(0);
  await page.getByLabel("Twój komentarz").fill("Tempo dobre. Rozciąganie łydki: https://youtu.be/abc123.");
  await page.getByRole("button", { name: "Wyślij" }).click();
  const link = page.getByRole("link", { name: /https:\/\/youtu\.be\/abc123/ });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("rel", "noopener noreferrer nofollow");
  await expect(link).toHaveAttribute("href", "https://youtu.be/abc123");
  const commentWrite = writes.find((w) => w.table === "comments" && w.method === "POST");
  expect(Object.keys(commentWrite?.body as object).sort()).toEqual(["activity_id", "author_id", "body"]);
  expect((commentWrite?.body as { author_id: string }).author_id).toBe(COACH);
  await noHorizontalScroll(page);
  await shot(page, "03-activity-thread");

  // Analizy
  await page.goto(`/app/trener/podopieczni/${ANNA}?sekcja=analizy`);
  await expect(page.getByRole("heading", { name: "Regularność" })).toBeVisible();
  await noHorizontalScroll(page);
  await shot(page, "04-hub-analysis");

  // Plan: the coach writes a note on today's day; only coach_note is sent.
  await page.goto(`/app/trener/podopieczni/${ANNA}?sekcja=plan`);
  await expect(page.getByText("Nogi ciężkie po pracy, skróciłam o 2 km.")).toBeVisible();
  const todayRow = db.plan_days!.find((d) => d.day === today) ?? db.plan_days!.find((d) => String(d.day) > today)!;
  const noteButtons = page.getByRole("button", { name: /^Notatka do dnia:/ });
  // The week before is folded unless the athlete wrote something there, so the day is found by its date, not by its place.
  const label = ` ${formatDayLabel(String(todayRow.day), { day: "numeric", month: "long" })},`;
  const dayIndex = (await noteButtons.evaluateAll((all) => all.map((b) => b.getAttribute("aria-label") ?? ""))).findIndex((l) => l.includes(label));
  const noteButton = noteButtons.nth(dayIndex);
  const noteField = page.getByLabel("Twoja notatka do dnia");
  // Closed by default: no field and no hint until the coach asks for one.
  await expect(noteField).toHaveCount(0);
  await expect(page.getByText("Sportowiec zobaczy ją", { exact: false })).toHaveCount(0);
  await expect(noteButton).toHaveAttribute("aria-expanded", "false");
  await shot(page, "05-hub-plan-notes-closed");
  // Cancel drops the text and gives the focus back to the button.
  await noteButton.click();
  await expect(noteField).toBeFocused();
  await expect(noteButton).toHaveAttribute("aria-expanded", "true");
  await noteField.fill("Na brudno");
  await noteField.locator("xpath=ancestor::form").getByRole("button", { name: "Anuluj" }).click();
  await expect(noteField).toHaveCount(0);
  await expect(noteButton).toBeFocused();
  await noteButton.click();
  await expect(noteField).toHaveValue("");
  await noteField.fill("Pierwsze 3 km spokojnie, potem tempo progowe. Łydka — jeśli boli, skróć.");
  // An unsaved draft survives opening and closing another day.
  await noteButtons.nth(dayIndex + 1).click();
  await expect(noteField).toHaveCount(2);
  await expect(noteField.nth(1)).toBeFocused();
  await shot(page, "05-hub-plan-notes-open");
  await noteField.nth(1).locator("xpath=ancestor::form").getByRole("button", { name: "Anuluj" }).click();
  await expect(noteField).toHaveValue(/^Pierwsze 3 km spokojnie/);
  await noteField.locator("xpath=ancestor::form").getByRole("button", { name: "Zapisz notatkę" }).click();
  await expect(page.getByText("Notatka zapisana.")).toBeVisible();
  await expect(noteField).toHaveCount(0);
  await expect(noteButton).toBeFocused();
  await expect(noteButton).toHaveText("Notatka");
  await expect(page.getByText("Od trenera:")).toHaveCount(1);
  const planWrite = writes.find((w) => w.table === "plan_days");
  expect(Object.keys(planWrite?.body as object)).toEqual(["coach_note"]);
  expect(db.plan_days!.find((d) => d.id === todayRow.id)?.coach_note).toBe("Pierwsze 3 km spokojnie, potem tempo progowe. Łydka — jeśli boli, skróć.");
  await noHorizontalScroll(page);
  await shot(page, "05-hub-plan");

  // Zdrowie, Dieta, Siłownia
  await page.goto(`/app/trener/podopieczni/${ANNA}?sekcja=zdrowie`);
  await expect(page.getByRole("heading", { name: "Zdrowie" })).toBeVisible();
  await expect(page.getByRole("img", { name: /^Waga:/ })).toBeVisible();
  await noHorizontalScroll(page);
  await shot(page, "06-hub-health");

  await page.goto(`/app/trener/podopieczni/${ANNA}?sekcja=dieta`);
  await expect(page.getByRole("heading", { name: "Dieta" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "Ten tydzień" })).toBeVisible();
  await noHorizontalScroll(page);
  await shot(page, "07-hub-nutrition");

  await page.goto(`/app/trener/podopieczni/${ANNA}?sekcja=silownia`);
  await expect(page.getByRole("link", { name: "Otwórz wykonanie" })).toHaveAttribute("href", `/app/trener/podopieczni/${ANNA}/silownia`);
  await expect(page.getByRole("link", { name: "Układaj plan" })).toBeVisible();
  await shot(page, "08-hub-strength");

  // A link without health or nutrition: those sections are not offered, and a forced address falls back.
  await page.goto(`/app/trener/podopieczni/${BARTEK}?sekcja=zdrowie`);
  await expect(nav.getByRole("link")).toHaveCount(3);
  await expect(page.getByRole("heading", { name: "Treningi" })).toBeVisible();

  // The athlete: coach note on the plan day ("Od trenera") and the coach's comment under the activity.
  const athlete = await openAsAthlete(browser, db);
  await athlete.page.goto("/app/plan");
  await expect(athlete.page.getByText("Od trenera:").first()).toBeVisible();
  await expect(athlete.page.getByText("Pierwsze 3 km spokojnie, potem tempo progowe.", { exact: false }).first()).toBeVisible();
  await noHorizontalScroll(athlete.page);
  await shot(athlete.page, "09-athlete-plan-coach-note");
  const newest = [...db.activities!].sort((a, b) => String(b.started_at).localeCompare(String(a.started_at)))[0]!;
  await athlete.page.goto(`/app/dziennik/${newest.id}`);
  await expect(athlete.page.getByRole("heading", { name: "Rozmowa z trenerem" })).toBeVisible();
  await expect(athlete.page.getByText("Trener", { exact: true })).toBeVisible();
  await expect(athlete.page.getByText("Nowy", { exact: true })).toHaveCount(1);
  await noHorizontalScroll(athlete.page);
  await shot(athlete.page, "10-athlete-activity-thread");
  await athlete.page.goto("/app");
  await shot(athlete.page, "11-athlete-today");
  await athlete.close();
});

/** Zones from the athlete's own result (10 km in 45:00); the coach has a much faster one that must never be used. */
const zonesRow = (id: string, userId: string, today: string, t10k: number) => ({
  ...base(id), user_id: userId, valid_from: addDays(today, -30), source: "race_result", race_result_id: null, hr_max: 188, hr_rest: null, lthr: 168, lt1_hr: null, lt2_hr: null,
  lt1_pace_s_per_km: null, lt2_pace_s_per_km: null, threshold_power: null, hr_zones: null, pace_zones: { t10k, basis: { kind: "10k", timeSeconds: t10k * 10 } }, note: null, created_by: userId,
});

test("coach builds the athlete's plan: add, edit, move, delete, conflict; the athlete's data stays theirs", async ({ page, context, browser }) => {
  test.setTimeout(120_000);
  const today = todayLocal();
  const db = await seed(today);
  db.athlete_zones = [zonesRow("z1", ANNA, today, 270), zonesRow("z2", COACH, today, 180)];
  db.plan_days!.push({ ...db.plan_days![0]!, id: "bartek-1", user_id: BARTEK, day: addDays(today, 1), title: "Bieg Bartka", athlete_note: null });
  const writes: Write[] = [];
  await installFakeSupabase(context, db, writes, COACH);
  await signIn(context, COACH, ["running"]);
  const annaDays = () => db.plan_days!.filter((d) => d.user_id === ANNA);
  const planWrites = () => writes.filter((w) => w.table === "plan_days");
  // Day with its month: "25 " alone also matches a card that says "20–25 min".
  const day = (iso: string) => page.getByRole("listitem").filter({ has: page.getByRole("article") }).filter({ hasText: new RegExp(`(^|\\D)${formatDayLabel(iso, { day: "numeric", month: "long" })}`) });

  await page.goto(`/app/trener/podopieczni/${ANNA}?sekcja=plan`);
  await expect(page.getByText("Nogi ciężkie po pracy, skróciłam o 2 km.")).toBeVisible();
  const before = annaDays().map((d) => d.id);

  // Add: a free day, the athlete's paces for the unit, own description.
  const free = Array.from({ length: 14 }, (_, i) => addDays(today, i + 1)).find((d) => !annaDays().some((p) => p.day === d))!;
  await page.getByRole("button", { name: /^Dodaj trening:/ }).first().click();
  const form = page.getByRole("form", { name: "Dodaj trening" });
  await form.getByLabel("Jednostka z katalogu").selectOption("P4");
  await expect(form.getByText("Tempa sportowca:")).toBeVisible();
  const paces = await form.getByText("Tempa sportowca:").locator("..").innerText();
  await noHorizontalScroll(page);
  await form.getByLabel("Dzień").fill(addDays(today, -1));
  await form.getByRole("button", { name: "Zapisz i dodaj kolejny" }).click();
  await expect(form.getByText("Wybierz dzisiejszy albo późniejszy dzień.")).toBeVisible();
  expect(planWrites()).toHaveLength(0);
  await form.getByLabel("Dzień").fill(free);
  await form.getByLabel("Kilometry").fill("12");
  await form.getByLabel("Opis treningu (opcjonalnie)").fill("Rozgrzewka 3 km, potem 4×2 km, przerwa 2 min trucht.");
  await shot(page, "20-coach-plan-add");
  await form.getByRole("button", { name: "Zapisz i zamknij" }).click();
  await expect(page.getByText(/^Dodano do planu:/)).toBeVisible();
  const added = annaDays().find((d) => !before.includes(d.id))!;
  expect(added).toMatchObject({ day: free, planned_distance_m: 12_000, status: "planned", athlete_note: null, created_by: COACH });
  for (const key of ["status", "athlete_note", "race_id", "created_by"]) expect(planWrites()[0]!.body).not.toHaveProperty(key);
  await noHorizontalScroll(page);
  await shot(page, "21-coach-plan-added");

  // Edit: time instead of distance. Only the workout columns go out.
  const addedRow = () => page.getByRole("listitem").filter({ hasText: "Rozgrzewka 3 km, potem 4×2 km" });
  await addedRow().getByRole("button", { name: /^Edytuj lub przenieś/ }).click();
  const edit = page.getByRole("form", { name: "Edytuj" });
  await edit.getByText("Czas", { exact: true }).click();
  await edit.getByLabel("Minuty").fill("75");
  await shot(page, "22-coach-plan-edit");
  await edit.getByRole("button", { name: "Zapisz" }).click();
  await expect(page.getByText(/^Zapisano zmiany:/)).toBeVisible();
  expect(annaDays().find((d) => d.id === added.id)).toMatchObject({ planned_duration_s: 4500, planned_distance_m: null, description: "Rozgrzewka 3 km, potem 4×2 km, przerwa 2 min trucht." });

  // Move beyond the visible weeks: the list grows, only the date and position are written.
  const later = addDays(today, 40);
  await addedRow().getByRole("button", { name: /^Edytuj lub przenieś/ }).click();
  await edit.getByLabel("Dzień").fill(later);
  await edit.getByRole("button", { name: "Zapisz" }).click();
  await expect(page.getByText(/^Przeniesiono:/)).toBeVisible();
  expect(Object.keys(planWrites().at(-1)!.body as object).sort()).toEqual(["day", "position"]);
  expect(annaDays().find((d) => d.id === added.id)?.day).toBe(later);

  // Conflict: the athlete shortens a run while the coach has the form open. Nothing is overwritten without a decision.
  const target = annaDays().filter((d) => String(d.day) > today && d.status === "planned" && d.id !== added.id).sort((a, b) => String(a.day).localeCompare(String(b.day)))[0]!;
  await day(String(target.day)).first().getByRole("button", { name: /^Edytuj lub przenieś/ }).click();
  await edit.getByLabel("Kilometry").fill("9");
  Object.assign(target, { planned_distance_m: 5000, updated_by: ANNA, updated_at: new Date().toISOString() });
  await edit.getByRole("button", { name: "Zapisz" }).click();
  await expect(edit.getByText(/Ten trening zmienił się w międzyczasie\. Teraz w planie: .*5 km/)).toBeVisible();
  expect(target.planned_distance_m).toBe(5000);
  await noHorizontalScroll(page);
  await shot(page, "23-coach-plan-conflict");
  await edit.getByRole("button", { name: "Zapisz" }).click();
  await expect(page.getByText(/^Zapisano zmiany:/)).toBeVisible();
  expect(target.planned_distance_m).toBe(9000);

  // The athlete finishes the day while the form is open: the coach's change is dropped, the status stays.
  await day(String(target.day)).first().getByRole("button", { name: /^Edytuj lub przenieś/ }).click();
  await edit.getByLabel("Kilometry").fill("14");
  Object.assign(target, { status: "done", updated_by: ANNA, updated_at: new Date().toISOString() });
  await edit.getByRole("button", { name: "Zapisz" }).click();
  await expect(page.getByText("Nic nie zmieniliśmy: sportowiec w międzyczasie oznaczył ten trening.")).toBeVisible();
  expect(target).toMatchObject({ status: "done", planned_distance_m: 9000 });
  await expect(day(String(target.day)).first().getByRole("button", { name: /^Edytuj/ })).toHaveCount(0);

  // A planned day with the athlete's note can be edited, not deleted (the note would go with it).
  const next = annaDays().filter((d) => String(d.day) > String(target.day) && d.id !== added.id).sort((a, b) => String(a.day).localeCompare(String(b.day)))[0]!;
  Object.assign(next, { athlete_note: "Tu mam wyjazd.", updated_at: new Date().toISOString() });
  await page.reload();
  await expect(day(String(next.day)).first().getByRole("button", { name: /^Edytuj/ })).toBeVisible();
  await expect(day(String(next.day)).first().getByText("usunąć go może tylko sportowiec", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "Pokaż kolejne 4 tygodnie" }).click();

  // Delete with confirmation.
  await addedRow().getByRole("button", { name: /^Usuń:/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Tego nie da się cofnąć.");
  await shot(page, "24-coach-plan-delete");
  await dialog.getByRole("button", { name: "Anuluj" }).click();
  expect(annaDays().some((d) => d.id === added.id)).toBe(true);
  await addedRow().getByRole("button", { name: /^Usuń:/ }).click();
  await dialog.getByRole("button", { name: "Usuń trening" }).click();
  await expect(page.getByText(/^Usunięto z planu:/)).toBeVisible();
  expect(annaDays().map((d) => d.id).sort()).toEqual([...before].sort());
  // Yesterday has a run in the journal and the athlete's note: it already happened, so nothing to edit there.
  const noted = page.getByRole("listitem").filter({ hasText: "Nogi ciężkie po pracy" });
  await expect(noted.getByRole("button", { name: /^(Usuń|Edytuj lub przenieś):/ })).toHaveCount(0);
  expect(annaDays().find((d) => d.athlete_note && String(d.day) < today)?.athlete_note).toBe("Nogi ciężkie po pracy, skróciłam o 2 km.");

  // Without plan_write the section is read-only.
  const sent = planWrites().length;
  await page.goto(`/app/trener/podopieczni/${BARTEK}?sekcja=plan`);
  await expect(page.getByText("Masz tylko podgląd planu.", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: /Dodaj trening|Edytuj|Usuń|notatkę/ })).toHaveCount(0);
  expect(planWrites()).toHaveLength(sent);
  await shot(page, "25-coach-plan-read-only");

  // Same paces on the athlete's own screen as in the coach's form (never the coach's 3:00/km result).
  const mine = annaDays().find((d) => d.id === target.id)!;
  Object.assign(mine, { status: "planned", day: today, coach_note: "Równe tempo." });
  const athlete = await openAsAthlete(browser, db);
  await athlete.page.goto("/app/plan");
  await expect(athlete.page.getByText("Od trenera:").first()).toBeVisible();
  await athlete.page.getByRole("button", { name: "Dodaj trening" }).first().click();
  await athlete.page.getByLabel("Jednostka z katalogu").selectOption("P4");
  await athlete.page.getByLabel("Kilometry").fill("12");
  await athlete.page.getByRole("button", { name: "Zapisz", exact: true }).click();
  const shown = paces.replace("Tempa sportowca:", "").split("·")[0]!.trim();
  expect(shown).toMatch(/\d:\d\d/);
  await expect(athlete.page.getByText(shown, { exact: false }).first()).toBeVisible();
  await noHorizontalScroll(athlete.page);
  await shot(athlete.page, "26-athlete-plan");
  await athlete.close();
});

test("coach types a week without the mouse, copies it to the next one and takes it back", async ({ page, context }) => {
  test.setTimeout(120_000);
  // A Friday: this week's own trainings can be copied too, so two weeks have a copy button. With the real date the test
  // passed or failed depending on the weekday.
  const today = "2026-12-18";
  await context.clock.setFixedTime(new Date(`${today}T10:00:00Z`));
  const db = await seed(today);
  const writes: Write[] = [];
  // An empty plan from today on: the whole next week is free.
  const monday = addDays(startOfWeek(today), 7);
  db.plan_days = db.plan_days!.filter((d) => String(d.day) < today);
  const before = db.plan_days.length;
  await installFakeSupabase(context, db, writes, COACH);
  await signIn(context, COACH, ["running"]);
  await page.goto(`/app/trener/podopieczni/${ANNA}?sekcja=plan`);
  await page.getByRole("button", { name: /^Dodaj trening:/ }).nth(1).click();

  // Unit, distance, Enter; the form moves to the next free day by itself.
  const form = page.getByRole("form", { name: "Dodaj trening" });
  const unit = form.getByLabel("Jednostka z katalogu");
  const date = form.getByLabel("Dzień");
  await shot(page, "30-coach-plan-new-session");
  const week: [string, string][] = [["E1", "8"], ["P4", "12"], ["E1", "10"]];
  for (const [i, [code, km]] of week.entries()) {
    await expect(date).toHaveValue(addDays(monday, i));
    await expect(unit).toBeFocused();
    await page.keyboard.type(code);
    await page.keyboard.press("Tab");
    await page.keyboard.type(km);
    if (code === "P4") await form.getByLabel("Opis treningu (opcjonalnie)").fill("6×1 km po 4:05, przerwa 2 min trucht.\nFilm: https://example.com/przebiezki");
    await (code === "P4" ? form.getByRole("button", { name: "Zapisz i dodaj kolejny" }).click() : page.keyboard.press("Enter"));
    await expect(page.getByText(/^Dodano do planu:/).last()).toBeVisible();
  }
  await expect(date).toHaveValue(addDays(monday, 3));
  await shot(page, "31-coach-plan-next-session");
  await form.getByRole("button", { name: "Zamknij", exact: true }).click();
  const planned = () => db.plan_days!.slice(before).map((d) => [d.day, d.catalog_unit_id, d.planned_distance_m]);
  expect(planned()).toEqual(week.map(([code, km], i) => [addDays(monday, i), catalogUnitId(code), Number(km) * 1000]));
  // The coach's own words are open on the day, with a link that works.
  await expect(page.getByRole("link", { name: /example\.com\/przebiezki/ })).toHaveAttribute("rel", "noopener noreferrer nofollow");

  // The whole week again, one tap; and back.
  const copyTypedWeek = page.getByRole("button", { name: "Skopiuj na następny tydzień: 21–27 grudnia", exact: true });
  const copied = page.getByText(/^Skopiowano 3 treningi na tydzień 28 grudnia – 3 stycznia\./);
  await expect(page.getByRole("button", { name: "Skopiuj na następny tydzień: 14–20 grudnia", exact: true })).toBeVisible();
  await copyTypedWeek.click();
  await expect(copied).toBeVisible();
  expect(planned().slice(3)).toEqual(week.map(([code, km], i) => [addDays(monday, i + 7), catalogUnitId(code), Number(km) * 1000]));
  await noHorizontalScroll(page);
  await shot(page, "32-coach-plan-week-copied");
  await page.getByRole("button", { name: "Cofnij" }).click();
  await expect(page.getByText("Cofnięto kopiowanie tygodnia.")).toBeVisible();
  expect(planned()).toHaveLength(3);

  // Something typed and not saved: another form opens only after a question, copying a week leaves it alone.
  await page.getByRole("button", { name: /^Dodaj trening:/ }).nth(1).click();
  await form.getByLabel("Kilometry").fill("7");
  await page.getByRole("button", { name: /^Edytuj lub przenieś:.*12 km/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Anuluj" }).click();
  await expect(form.getByLabel("Kilometry")).toHaveValue("7");
  await copyTypedWeek.click();
  await expect(copied).toBeVisible();
  await expect(form.getByLabel("Kilometry")).toHaveValue("7");
  await page.getByRole("button", { name: "Cofnij" }).click();
  await expect(page.getByText("Cofnięto kopiowanie tygodnia.")).toBeVisible();
  await page.getByRole("button", { name: /^Edytuj lub przenieś:.*12 km/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Odrzuć" }).click();
  await expect(form).toHaveCount(0);
  await page.getByRole("form", { name: "Edytuj" }).getByRole("button", { name: "Anuluj" }).click();

  // One session on another day: everything but the date is already filled in.
  await page.getByRole("button", { name: /^Kopiuj na inny dzień:.*12 km/ }).click();
  await expect(form.getByLabel("Kilometry")).toHaveValue("12");
  await expect(form.getByLabel("Opis treningu (opcjonalnie)")).toHaveValue(/^6×1 km po 4:05/);
  await form.getByRole("button", { name: "Zapisz i zamknij" }).click();
  await expect(form).toHaveCount(0);
  expect(planned()).toHaveLength(4);
});

test("coach changes the km of a hard session from a level-based plan: the session and its paces stay", async ({ page, context }) => {
  const today = todayLocal();
  const db = await seed(today);
  const writes: Write[] = [];
  const date = addDays(startOfWeek(today), 8);
  const session = {
    ...db.plan_days![0]!, id: "level-1", user_id: ANNA, day: date, status: "planned", race_id: null, athlete_note: null, coach_note: null, catalog_unit_id: catalogUnitId("P3"), title: "5×1 km",
    description: "Rozgrzewka ok. 2 km (5:41–6:11/km). 5×1 km w tempie progowym (4:31/km), przerwa 1:00 truchtu. Schłodzenie ok. 2 km.",
    intensity: "Q 5 km @4:31 · E @5:41–6:11", planned_distance_m: 10_000, planned_duration_s: null, hr_limit: null,
  };
  db.plan_days = [session];
  await installFakeSupabase(context, db, writes, COACH);
  await signIn(context, COACH, ["running"]);
  await page.goto(`/app/trener/podopieczni/${ANNA}?sekcja=plan`);
  const row = page.getByRole("article").filter({ hasText: "5×1 km" });
  await expect(row).toContainText("Q 4:31");
  await shot(page, "33-coach-level-day");
  await row.getByRole("button", { name: /^Edytuj lub przenieś/ }).click();
  const edit = page.getByRole("form", { name: "Edytuj" });
  await expect(edit).toContainText("Q 4:31");
  await edit.getByLabel("Kilometry").fill("6");
  await expect(edit.getByText(/potrzebuje co najmniej 8 km/)).toBeVisible();
  await noHorizontalScroll(page);
  await shot(page, "34-coach-level-day-too-short");
  await edit.getByLabel("Kilometry").fill("12");
  await expect(edit.getByText(/potrzebuje co najmniej/)).toHaveCount(0);
  await edit.getByRole("button", { name: "Zapisz" }).click();
  await expect(page.getByText(/^Zapisano zmiany:/)).toBeVisible();
  expect(db.plan_days![0]).toMatchObject({ title: "5×1 km", planned_distance_m: 12_000, intensity: session.intensity, catalog_unit_id: session.catalog_unit_id });
  expect(db.plan_days![0]!.description).toBe(session.description.replaceAll("ok. 2 km", "ok. 3 km"));
  await expect(row).toContainText("Q 4:31");
});

import { describe, expect, it } from "vitest";
import { createActivitiesRepo } from "./activities";
import { CONTEXT_MAX_ACTIVITIES, loadOwnContext } from "./assistant-context";
import { COACH_LIMITS, createCoachRepo, sessionTitleFrom } from "./coach";
import { createGoalsRepo } from "./goals";
import { LOCAL_USER_ID } from "./index";
import { createPlanRepo } from "./plan";
import { createProfileRepo } from "./profile";
import { createRacesRepo } from "./races";
import { memoryStore } from "./store";
import { createWellnessRepo } from "./wellness";

describe("createCoachRepo", () => {
  it("karta: przycięte teksty, puste pola jako null, bez zgody AI na start", async () => {
    const repo = createCoachRepo(memoryStore());
    const card = await repo.addAthlete({ name: "  Anna Kowalska ", goal: "  ", notes: " 10 km 48:30 ", hrmax: 186 });
    expect(card).toMatchObject({
      user_id: LOCAL_USER_ID,
      name: "Anna Kowalska",
      goal: null,
      notes: "10 km 48:30",
      hrmax: 186,
      lthr: null,
      ai_consent_on: null,
      archived: false,
    });
    await expect(async () => repo.addAthlete({ name: "   " })).rejects.toThrow();
    await expect(async () => repo.updateAthlete(card.id, { name: " " })).rejects.toThrow();
  });

  it("lista: aktywni alfabetycznie, zarchiwizowani na końcu", async () => {
    const repo = createCoachRepo(memoryStore());
    const z = await repo.addAthlete({ name: "Zofia" });
    await repo.addAthlete({ name: "Ądam" });
    await repo.addAthlete({ name: "Bartek" });
    await repo.updateAthlete(z.id, { archived: true });
    const a = await repo.addAthlete({ name: "Alicja" });
    await repo.updateAthlete(a.id, { archived: true });
    expect((await repo.listAthletes()).map((c) => c.name)).toEqual(["Ądam", "Bartek", "Alicja", "Zofia"]);
  });

  it("zgoda na AI: zapis dnia i wycofanie", async () => {
    const repo = createCoachRepo(memoryStore());
    const card = await repo.addAthlete({ name: "Anna" });
    expect((await repo.updateAthlete(card.id, { ai_consent_on: "2026-11-12" })).ai_consent_on).toBe("2026-11-12");
    expect((await repo.updateAthlete(card.id, { ai_consent_on: "" })).ai_consent_on).toBeNull();
  });

  it("rozmowy: osobno dla podopiecznego i dla własnych danych, wiadomości od najstarszej", async () => {
    let tick = 0;
    const repo = createCoachRepo(memoryStore(), { now: () => new Date(Date.UTC(2026, 10, 12, 10, 0, tick++)) });
    const card = await repo.addAthlete({ name: "Anna" });
    const first = await repo.startSession(card.id, "Oceń tydzień 3\nszczegóły niżej");
    const second = await repo.startSession(card.id, "Plan na start");
    const own = await repo.startSession(null, "Jak wyglądał mój tydzień?");
    expect(first.title).toBe("Oceń tydzień 3");
    expect((await repo.listSessions(card.id)).map((s) => s.id)).toEqual([second.id, first.id]);
    expect((await repo.listSessions(null)).map((s) => s.id)).toEqual([own.id]);

    await repo.addMessage(first.id, "user", "Tydzień 3", 2);
    await repo.addMessage(first.id, "assistant", "Wygląda dobrze.");
    await repo.addMessage(second.id, "user", "Inna rozmowa");
    const messages = await repo.listMessages(first.id);
    expect(messages.map((m) => [m.role, m.content, m.attachments])).toEqual([
      ["user", "Tydzień 3", 2],
      ["assistant", "Wygląda dobrze.", 0],
    ]);
  });

  it("usunięcie karty usuwa jej rozmowy i wiadomości, cudzych nie rusza", async () => {
    const repo = createCoachRepo(memoryStore());
    const anna = await repo.addAthlete({ name: "Anna" });
    const jan = await repo.addAthlete({ name: "Jan" });
    const annaSession = await repo.startSession(anna.id, "A");
    const janSession = await repo.startSession(jan.id, "J");
    const own = await repo.startSession(null, "Moje");
    await repo.addMessage(annaSession.id, "user", "a");
    await repo.addMessage(janSession.id, "user", "j");
    await repo.addMessage(own.id, "user", "m");

    await repo.removeAthlete(anna.id);
    expect((await repo.listAthletes()).map((c) => c.name)).toEqual(["Jan"]);
    expect(await repo.getSession(annaSession.id)).toBeNull();
    expect((await repo.messages.exportAll()).map((m) => m.content).sort()).toEqual(["j", "m"]);
    expect(await repo.listSessions(null)).toHaveLength(1);
  });

  it("własne instrukcje: jeden wiersz, nadpisywany", async () => {
    const repo = createCoachRepo(memoryStore());
    expect(await repo.instructions()).toBeNull();
    await repo.saveInstructions(" Pisz krótko. ");
    await repo.saveInstructions("Pisz konkretnie.");
    expect(await repo.instructions()).toBe("Pisz konkretnie.");
    expect(await repo.settings.exportAll()).toHaveLength(1);
    await repo.saveInstructions("  ");
    expect(await repo.instructions()).toBeNull();
  });

  it("limity jak w bazie: tytuł i wiadomość przycinane, załączniki 0–8", async () => {
    const repo = createCoachRepo(memoryStore());
    expect(sessionTitleFrom("x".repeat(200))).toHaveLength(60);
    expect(sessionTitleFrom("  \n ")).toBe("Rozmowa");
    const session = await repo.startSession(null, "x".repeat(200));
    expect(session.title.length).toBeLessThanOrEqual(COACH_LIMITS.title);
    const message = await repo.addMessage(session.id, "user", "y".repeat(COACH_LIMITS.message + 10), 20);
    expect(message.content).toHaveLength(COACH_LIMITS.message);
    expect(message.attachments).toBe(COACH_LIMITS.attachments);
  });
});

describe("loadOwnContext", () => {
  const TODAY = "2026-11-12";

  async function seeded() {
    const store = memoryStore();
    const activities = createActivitiesRepo(store);
    await activities.addManual({
      started_at: "2026-11-10T06:30:00Z",
      local_date: "2026-11-10",
      title: "Rozbieganie",
      distance_m: 10_000,
      duration_s: 3000,
      avg_hr: 142,
      rpe: 3,
      notes: "Lekko, bez zadyszki.",
    });
    await activities.addManual({ started_at: "2026-11-08T08:00:00Z", local_date: "2026-11-08", sport: "ride", distance_m: 30_000, duration_s: 4500 });
    await activities.addManual({ started_at: "2026-09-01T08:00:00Z", local_date: "2026-09-01", title: "Stary trening", distance_m: 5000, duration_s: 1500 });
    // Wiersz ze Stravy (zapisuje go tylko serwer) — nie może trafić do AI.
    await activities.activities.insert({
      ...(await activities.list())[0]!,
      source: "strava" as never,
      title: "Trening ze Stravy",
      started_at: "2026-11-11T06:30:00Z",
      local_date: "2026-11-11",
      distance_m: 12_345,
    });

    const races = createRacesRepo(store);
    const race = await races.add({ name: "Półmaraton Warszawski", raceDate: "2027-03-28", distanceKm: 21.0975, priority: "A", goalTimeS: 6300, predictedTimeS: 6120 });
    await createPlanRepo(store).add({ day: "2026-11-13", unit: "E1", title: "8 km spokojnie", distanceKm: 8 });
    await createPlanRepo(store).add({ day: "2026-11-30", title: "Poza zakresem", distanceKm: 5 });
    const profile = createProfileRepo(store);
    await profile.addVersion({ validFrom: "2026-10-01", source: "race", hrMax: 186, lthr: 168, paceZones: { basis: "t10k", t10k: 300 } as never });

    const wellness = createWellnessRepo(store);
    await wellness.saveDay("2026-10-20", { weight_kg: 79.4 });
    await wellness.saveDay("2026-11-11", { weight_kg: 78.2, sleep_minutes: 450, resting_hr: 48 });
    const goals = createGoalsRepo(store);
    await goals.saveSimple({ kind: "weeklyKm", target: 50, startDate: "2026-11-01" });
    await goals.saveSimple({ kind: "steps", target: 9000, startDate: "2026-11-01" });
    return { store, race };
  }

  it("treningi, plan, starty i profil — z liczbami policzonymi przez core", async () => {
    const { store } = await seeded();
    const text = await loadOwnContext(store, TODAY, { granted: { health_data: true } });
    expect(text).toContain("2026-11-10 bieg, „Rozbieganie”, 10,00 km, 50:00, tempo 5:00/km, śr. tętno 142, RPE 3, notatka: Lekko, bez zadyszki.");
    expect(text).toContain("2026-11-08 rower, 30,00 km, 1:15:00");
    expect(text).not.toContain("tempo 2:30"); // rower bez tempa biegowego
    expect(text).toContain("tydzień od 2026-11-09: 10,0 km biegu, 1 tr.");
    expect(text).toContain("2026-11-13: 8 km spokojnie, jednostka E1, zaplanowany");
    expect(text).not.toContain("Poza zakresem");
    expect(text).toContain("2027-03-28: Półmaraton Warszawski, 21,10 km, priorytet A, cel 1:45:00");
    expect(text).not.toContain("prognoza"); // zapisana dawniej prognoza startu nie trafia do asystenta
    expect(text).toContain("Tempo na 10 km z profilu (T10K): 5:00/km");
    expect(text).toContain("Tętno progowe (LTHR): 168");
    expect(text).not.toContain("Stary trening");
  });

  it("dane ze Stravy nigdy nie trafiają do kontekstu", async () => {
    const { store } = await seeded();
    const text = await loadOwnContext(store, TODAY, { granted: { health_data: true } });
    expect(text).not.toContain("Trening ze Stravy");
    expect(text).not.toContain("12,35");
    expect(text).not.toContain("2026-11-11 bieg");
  });

  it("wyniki badań wpisane przez trenera nie trafiają do AI (T10K jest sportowca i zostaje)", async () => {
    const { store } = await seeded();
    const profile = createProfileRepo(store);
    const own = await loadOwnContext(store, TODAY);
    expect(own).toContain("Tętno maksymalne: 186");
    const byCoach = await profile.addVersion({ validFrom: "2026-11-01", source: "lab_test", hrMax: 191, lthr: 173, paceZones: { basis: null, t10k: 300 } });
    await profile.zones.update(byCoach.id, { created_by: "cccccccc-cccc-4ccc-8ccc-cccccccccccc" });
    const text = await loadOwnContext(store, TODAY);
    expect(text).not.toMatch(/191|173|Tętno maksymalne|Tętno progowe/);
    expect(text).toContain("T10K");
    // Przyjęty wynik startu: własna wersja z HRmax przeniesionym od trenera i własnym LTHR.
    await profile.addVersion({ validFrom: "2026-11-05", source: "race", hrMax: 191, lthr: 169, paceZones: { basis: null, t10k: 298 } });
    const later = await loadOwnContext(store, TODAY);
    expect(later).not.toContain("191");
    expect(later).toContain("Tętno progowe (LTHR): 169");
  });

  it("bez zgody na Dane o zdrowiu: bez wagi, snu, tętna spoczynkowego i celów zdrowotnych", async () => {
    const { store } = await seeded();
    const withConsent = await loadOwnContext(store, TODAY, { granted: { health_data: true } });
    expect(withConsent).toContain("Masa ciała: 78.2 kg, zmiana w 28 dni: -1.2 kg");
    expect(withConsent).toContain("Sen (średnia z 7 dni): 7:30 h");
    expect(withConsent).toContain("Tętno spoczynkowe (średnia z 7 dni): 48");
    expect(withConsent).toContain("kroki dziennie: cel 9000");

    const without = await loadOwnContext(store, TODAY);
    expect(without).not.toMatch(/Masa ciała|Sen \(|spoczynkowe|kroki dziennie/);
    expect(without).toContain("kilometry w tygodniu: cel 50");
    expect(without).toContain("Rozbieganie");
  });

  it("pusty magazyn = pusty tekst; długa historia jest przycinana jawnie", async () => {
    expect(await loadOwnContext(memoryStore(), TODAY)).toBe("");
    const store = memoryStore();
    const activities = createActivitiesRepo(store);
    for (let i = 0; i < CONTEXT_MAX_ACTIVITIES + 5; i++) {
      const hour = String(i % 24).padStart(2, "0");
      const day = `2026-11-${String(10 + Math.floor(i / 24)).padStart(2, "0")}`;
      await activities.addManual({ started_at: `${day}T${hour}:00:00Z`, local_date: day, distance_m: 1000, duration_s: 300 });
    }
    const text = await loadOwnContext(store, TODAY);
    expect(text).toContain(`(pokazano ${CONTEXT_MAX_ACTIVITIES} najnowszych z ${CONTEXT_MAX_ACTIVITIES + 5})`);
  });
});

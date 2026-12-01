import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { getLegalDocument } from "@wydolni/core/legal-documents";
import { describe, expect, it } from "vitest";
import { CONSENT_COLLECTIONS } from "@wydolni/core/consent-scope";
import { countAllData, deleteAllData, LOCAL_COLLECTIONS } from "./account";
import {
  CONSENT_DATA_MODULES,
  consentStatesFrom,
  createConsentsRepo,
  deleteConsentData,
  grantedFrom,
  withdrawConsent,
  type ConsentRow,
} from "./consents";
import { createGoalsRepo } from "./goals";
import { createNutritionRepo } from "./nutrition";
import { withRemote } from "./remote";
import { memoryStore } from "./store";
import { supabaseRemote } from "./supabase";
import { fakeSupabase } from "./testing/fake-supabase";
import { createWellnessRepo } from "./wellness";
import { LOCAL_USER_ID } from "./index";

const TEXT = "Zgadzam się na przetwarzanie Danych o zdrowiu.";

/** Zegar rosnący o sekundę na każde wywołanie (kolejność wpisów po created_at). */
function ticking(start = "2026-11-02T10:00:00Z") {
  let t = new Date(start).getTime();
  return () => new Date((t += 1000));
}

describe("zgody (append-only)", () => {
  it("domyślnie żadna zgoda nie jest wyrażona", async () => {
    const repo = createConsentsRepo(memoryStore());
    const states = await repo.states();
    expect(Object.keys(states)).toEqual(["health_data", "nutrition_data", "marketing_email", "ai_features"]);
    expect(Object.values(states).every((s) => !s.granted && s.at === null)).toBe(true);
    expect(await repo.isGranted("health_data")).toBe(false);
  });

  it("wyrażenie zapisuje dowód: wersja Polityki, SHA-256 pokazanej treści, kanał", async () => {
    const repo = createConsentsRepo(memoryStore(), { now: ticking() });
    const row = await repo.grant("health_data", { text: TEXT, channel: "web" });
    expect(row).toMatchObject({
      user_id: LOCAL_USER_ID,
      purpose: "health_data",
      granted: true,
      document_version: `privacy_policy@${getLegalDocument("privacy_policy").version}`,
      text_hash: createHash("sha256").update(TEXT, "utf8").digest("hex"),
      channel: "web",
    });
    expect(row.text_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(await repo.isGranted("health_data")).toBe(true);
    expect(await repo.isGranted("nutrition_data")).toBe(false);
  });

  it("wycofanie dopisuje nowy wpis; historia zostaje", async () => {
    const repo = createConsentsRepo(memoryStore(), { now: ticking() });
    await repo.grant("nutrition_data", { text: TEXT, channel: "android" });
    await repo.withdraw("nutrition_data", { text: TEXT, channel: "android" });
    const states = await repo.states();
    expect(states.nutrition_data).toMatchObject({ granted: false, at: "2026-11-02T10:00:02.000Z" });
    expect((await repo.history()).map((r) => r.granted)).toEqual([true, false]);
  });

  it("bez treści zgody nie ma dowodu — odmowa zapisu", async () => {
    const repo = createConsentsRepo(memoryStore());
    expect(() => repo.grant("health_data", { text: "  ", channel: "web" })).toThrow();
  });

  it("repozytorium nie wystawia edycji ani usuwania wpisów", () => {
    const repo = createConsentsRepo(memoryStore()) as unknown as Record<string, unknown>;
    expect(repo.update).toBeUndefined();
    expect(repo.remove).toBeUndefined();
    expect(Object.keys(repo).sort()).toEqual(
      ["acceptDocument", "grant", "history", "isGranted", "onAccount", "pendingAcceptance", "states", "withdraw"].sort(),
    );
  });

  it("stan liczy najnowszy wpis i pomija cele spoza listy", () => {
    const row = (purpose: string, granted: boolean, created_at: string) => ({ purpose, granted, created_at, document_version: "x@1" }) as ConsentRow;
    const states = consentStatesFrom([
      row("marketing_email", true, "2026-11-01T00:00:00Z"),
      row("profiling", true, "2026-11-01T00:00:01Z"),
      row("marketing_email", false, "2026-11-01T00:00:02Z"),
    ]);
    expect(states.marketing_email.granted).toBe(false);
    expect("profiling" in states).toBe(false);
  });
});

describe("akceptacje Dokumentów", () => {
  it("wymagane: Regulamin i Regulamin społeczności; akceptacja zapisuje wersję i hash z rejestru", async () => {
    const repo = createConsentsRepo(memoryStore());
    expect((await repo.pendingAcceptance()).map((d) => d.id)).toEqual(["terms", "community_rules"]);
    const event = await repo.acceptDocument("terms");
    const terms = getLegalDocument("terms");
    expect(event).toMatchObject({ event_type: "document_accepted", document: "terms", document_version: terms.version, document_hash: terms.sha256 });
    expect((await repo.pendingAcceptance()).map((d) => d.id)).toEqual(["community_rules"]);
  });

  it("akceptacja starej treści (inny hash) nie wystarcza", async () => {
    const store = memoryStore();
    const old = { id: "e1", created_at: "2026-01-01T00:00:00Z", user_id: LOCAL_USER_ID, event_type: "document_accepted", document: "terms", document_version: "0.0", document_hash: "0".repeat(64) };
    await store.setItem("wydolni:v1:legal_events", JSON.stringify([old]));
    expect((await createConsentsRepo(store).pendingAcceptance()).map((d) => d.id)).toContain("terms");
  });
});

describe("dane objęte zgodą", () => {
  it("wycofanie zgody żywieniowej pozwala usunąć tylko dane żywienia; zgody zostają", async () => {
    const store = memoryStore();
    await createNutritionRepo(store).settings.insert({ user_id: LOCAL_USER_ID, body_weight_kg: 70 } as never);
    await createWellnessRepo(store).saveDay("2026-11-01", { weight_kg: 70 });
    const repo = createConsentsRepo(store);
    await repo.grant("nutrition_data", { text: TEXT, channel: "web" });
    await repo.withdraw("nutrition_data", { text: TEXT, channel: "web" });

    expect(await deleteConsentData(store, "nutrition_data")).toBe(1);
    const counts = await countAllData(store);
    expect(counts.nutrition_settings).toBe(0);
    expect(counts.wellness_days).toBe(1);
    expect(counts.consents).toBe(2);
    expect(await deleteConsentData(store, "marketing_email")).toBe(0);
  });

  it("zgoda zdrowotna obejmuje wagę i regenerację", async () => {
    const store = memoryStore();
    await createWellnessRepo(store).saveDay("2026-11-01", { resting_hr: 48 });
    expect(await deleteConsentData(store, "health_data")).toBe(1);
    expect((await countAllData(store)).wellness_days).toBe(0);
  });

  it("zgoda zdrowotna obejmuje też cele wagi, kroków i snu; cele biegowe zostają", async () => {
    const store = memoryStore();
    const goals = createGoalsRepo(store);
    await goals.saveSimple({ kind: "steps", target: 8000, startDate: "2026-11-02" });
    await goals.saveSimple({ kind: "sleep", target: 7.5, startDate: "2026-11-02" });
    await goals.saveSimple({ kind: "raceTime", target: 2400, startDate: "2026-11-02", raceId: "r1" });
    expect(await deleteConsentData(store, "nutrition_data")).toBe(0);
    expect(await deleteConsentData(store, "health_data")).toBe(2);
    expect((await goals.active()).map((g) => g.kind)).toEqual(["race_time"]);
  });

  it("wycofanie bez konta zostawia dane w urządzeniu (usuwa je Użytkownik)", async () => {
    const store = memoryStore();
    await createWellnessRepo(store).saveDay("2026-11-01", { weight_kg: 70 });
    const now = ticking();
    await createConsentsRepo(store, { now }).grant("health_data", { text: TEXT, channel: "web" });
    expect(await withdrawConsent(store, "health_data", { text: TEXT, channel: "web" }, { now })).toEqual({ onAccount: false, deleted: null, deleteFailed: false });
    expect(await createConsentsRepo(store).isGranted("health_data")).toBe(false);
    expect((await countAllData(store)).wellness_days).toBe(1);
  });

  it("„Usuń wszystkie dane” czyści też zgody w trybie lokalnym (brama pokaże się od nowa)", async () => {
    const store = memoryStore();
    await createConsentsRepo(store).grant("health_data", { text: TEXT, channel: "web" });
    await deleteAllData(store);
    expect(await createConsentsRepo(store).isGranted("health_data")).toBe(false);
  });
});

describe("zgody na koncie", () => {
  const ME = "11111111-1111-4111-8111-111111111111";

  it("zalogowany: zgoda idzie przez record_consent na konto, nie do urządzenia", async () => {
    const fake = fakeSupabase({ userId: ME });
    const device = memoryStore();
    const repo = createConsentsRepo(withRemote(device, supabaseRemote(fake.client)));
    expect(await repo.onAccount()).toBe(true);
    expect(await repo.isGranted("health_data")).toBe(false);

    const row = await repo.grant("health_data", { text: TEXT, channel: "web" });
    expect(row).toMatchObject({ user_id: ME, purpose: "health_data", granted: true, channel: "web" });
    expect(fake.rpcCalls.map((c) => c.fn)).toEqual(["record_consent"]);
    expect(fake.rpcCalls[0]!.args).toMatchObject({
      p_purpose: "health_data",
      p_granted: true,
      p_text_hash: createHash("sha256").update(TEXT, "utf8").digest("hex"),
      p_channel: "web",
    });
    expect(await repo.isGranted("health_data")).toBe(true);
    expect(grantedFrom(await repo.states())).toEqual({ health_data: true, nutrition_data: false });
    expect(await device.getItem("wydolni:v1:consents")).toBeNull();
  });

  it("zgoda z onboardingu (wiersz na koncie) otwiera bramkę; wycofanie ją zamyka", async () => {
    const fake = fakeSupabase({ userId: ME });
    fake.rows("consents").push({ id: "c1", created_at: "2026-11-02T10:00:00Z", user_id: ME, purpose: "nutrition_data", granted: true });
    const repo = createConsentsRepo(withRemote(memoryStore(), supabaseRemote(fake.client)));
    expect(await repo.isGranted("nutrition_data")).toBe(true);
    await repo.withdraw("nutrition_data", { text: TEXT, channel: "web" });
    expect(await repo.isGranted("nutrition_data")).toBe(false);
    expect((await repo.history()).map((r) => r.granted)).toEqual([true, false]);
  });

  it("zgoda z urządzenia nie przechodzi na konto (i odwrotnie)", async () => {
    const fake = fakeSupabase({ userId: ME });
    const device = memoryStore();
    await createConsentsRepo(device).grant("health_data", { text: TEXT, channel: "web" });
    const store = withRemote(device, supabaseRemote(fake.client));
    expect(await createConsentsRepo(store).isGranted("health_data")).toBe(false);
    fake.setUser(null);
    expect(await createConsentsRepo(store).onAccount()).toBe(false);
    expect(await createConsentsRepo(store).isGranted("health_data")).toBe(true);
  });

  it("wycofanie na koncie od razu usuwa z konta dane objęte zgodą (Polityka, art. 17 RODO)", async () => {
    const fake = fakeSupabase({ userId: ME });
    const store = withRemote(memoryStore(), supabaseRemote(fake.client));
    await createConsentsRepo(store).grant("health_data", { text: TEXT, channel: "web" });
    await createWellnessRepo(store).saveDay("2026-11-01", { weight_kg: 70 });
    await createNutritionRepo(store).settings.insert({ user_id: LOCAL_USER_ID, body_weight_kg: 70 } as never);
    expect(fake.rows("wellness_days")).toHaveLength(1);

    expect(await withdrawConsent(store, "health_data", { text: TEXT, channel: "web" })).toEqual({ onAccount: true, deleted: 1, deleteFailed: false });
    expect(fake.rows("wellness_days")).toHaveLength(0);
    expect(fake.rows("nutrition_settings")).toHaveLength(1);
    expect(await createConsentsRepo(store).isGranted("health_data")).toBe(false);
    // Zgoda marketingowa nie ma danych — nic nie usuwamy.
    expect(await withdrawConsent(store, "marketing_email", { text: TEXT, channel: "web" })).toEqual({ onAccount: true, deleted: null, deleteFailed: false });
  });

  it("konto bez obsługi zgód: brak zgód i odmowa zapisu (fail-closed)", async () => {
    const store = withRemote(memoryStore(), { current: async () => ({ userId: ME, handles: () => false, collection: () => null }) });
    const repo = createConsentsRepo(store);
    expect(await repo.isGranted("health_data")).toBe(false);
    await expect(repo.grant("health_data", { text: TEXT, channel: "web" })).rejects.toThrow(/nie obsługuje/);
  });
});

describe("rejestr", () => {
  it("zakres zgód w core = kolekcje modułów usuwanych przy wycofaniu", () => {
    const article9 = ["health_data", "nutrition_data"] as const;
    for (const purpose of article9) {
      const modules = new Set(CONSENT_DATA_MODULES[purpose]);
      const collections = LOCAL_COLLECTIONS.filter((c) => modules.has(c.module)).map((c) => c.name);
      expect([...collections].sort()).toEqual([...CONSENT_COLLECTIONS[purpose]].sort());
    }
  });

  it("consents.ts korzysta z kolekcji zarejestrowanych w account.ts", () => {
    const source = readFileSync(new URL("./consents.ts", import.meta.url), "utf8");
    expect(source).toContain('localCollection<ConsentRow>(store, "consents"');
    expect(source).toContain('localCollection<LegalEventRow>(store, "legal_events"');
  });
});

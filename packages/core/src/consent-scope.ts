// Zakres zgód z art. 9 RODO: które dane wymagają której zgody. Jedno źródło dla bramek w UI (web, mobile),
// migracji urządzenie → konto i odczytów, które mieszają dane kilku modułów (np. „Dziś”, cele).
// Nazwy kolekcji = nazwy tabel w bazie; rodzaje celów = `goals.kind`.

import type { TrendDay } from "./trends";

/** Zgody na Dane o zdrowiu (art. 9 RODO) — bez nich dane z ich zakresu nie są zapisywane. */
export type Article9Purpose = "health_data" | "nutrition_data";
export const ARTICLE9_PURPOSES: readonly Article9Purpose[] = ["health_data", "nutrition_data"];

/** Stan zgód potrzebny do decyzji (brak wpisu = brak zgody). */
export type GrantedConsents = Partial<Record<Article9Purpose, boolean>>;

/** Kolekcje zapisywane w całości tylko po zgodzie. */
export const CONSENT_COLLECTIONS: Record<Article9Purpose, readonly string[]> = {
  health_data: ["wellness_days"],
  nutrition_data: [
    "meals",
    "foods",
    "recipes",
    "nutrition_settings",
    "nutrition_days",
    "food_favorites",
    "meal_templates",
    "water_days",
  ],
};

/**
 * Cele zależne od Danych o zdrowiu: waga (masa ciała, tempo zmiany), kroki i sen (postęp z wpisów regeneracji).
 * Km na tydzień i czas na start liczą się z dziennika i planu — zostają bez zgody.
 */
export const HEALTH_GOAL_KINDS: readonly string[] = ["weight", "steps", "sleep"];

/** Zgoda wymagana do zapisu wiersza kolekcji (null = bez zgody art. 9). `goals` zależy od rodzaju celu. */
export function requiredConsent(collection: string, row?: Readonly<Record<string, unknown>> | null): Article9Purpose | null {
  for (const purpose of ARTICLE9_PURPOSES) {
    if (CONSENT_COLLECTIONS[purpose].includes(collection)) return purpose;
  }
  if (collection === "goals") {
    // Fail-closed: cel bez rozpoznanego rodzaju traktujemy jak zdrowotny.
    const kind = row?.["kind"];
    return typeof kind === "string" && !HEALTH_GOAL_KINDS.includes(kind) ? null : "health_data";
  }
  return null;
}

/** Czy wiersz wolno zapisać (albo przenieść na konto) przy danym stanie zgód. */
export function consentAllows(granted: GrantedConsents, collection: string, row?: Readonly<Record<string, unknown>> | null): boolean {
  const purpose = requiredConsent(collection, row);
  return purpose === null || granted[purpose] === true;
}

/** Zgody z art. 9, których brakuje spośród potrzebnych (kolejność jak w `ARTICLE9_PURPOSES`). */
export function missingConsents(granted: GrantedConsents, needed: readonly Article9Purpose[]): Article9Purpose[] {
  return ARTICLE9_PURPOSES.filter((p) => needed.includes(p) && granted[p] !== true);
}

const HEALTH_FIELDS = ["weightKg", "steps", "sleepHours", "rhr", "hrv", "mood", "energy"] as const;

/**
 * Dni trendu bez pól, na które nie ma zgody: bez `health_data` znikają waga, kroki, sen, RHR, HRV i samopoczucie,
 * bez `nutrition_data` — kcal z posiłków. Dni bez żadnej wartości są pomijane. Wyliczenia (TDEE, bilans, prognozy)
 * działają wtedy tak, jakby tych danych nie było.
 */
export function consentScopedDays(days: readonly TrendDay[], granted: GrantedConsents): TrendDay[] {
  const health = granted.health_data === true;
  const nutrition = granted.nutrition_data === true;
  if (health && nutrition) return [...days];
  const out: TrendDay[] = [];
  for (const day of days) {
    const next: TrendDay = { ...day };
    if (!health) for (const field of HEALTH_FIELDS) delete next[field];
    if (!nutrition) delete next.intakeKcal;
    const hasValue = Object.entries(next).some(([key, value]) => key !== "day" && typeof value === "number");
    if (hasValue) out.push(next);
  }
  return out;
}

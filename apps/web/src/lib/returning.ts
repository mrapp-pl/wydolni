/** Klucze kolekcji trybu lokalnego (`wydolni:v1:<nazwa>`, patrz `@wydolni/data` collection.ts). */
const PLAN_KEY = "wydolni:v1:plan_days";
const JOURNAL_KEY = "wydolni:v1:activities";

export interface ReturningTargets {
  plan: boolean;
  journal: boolean;
}

function hasRows(raw: string | null): boolean {
  if (!raw) return false;
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0;
  } catch {
    return false;
  }
}

/** Czy na tym urządzeniu jest już plan albo dziennik (strona główna pokazuje wtedy skrót powrotu). Błąd odczytu = nie. */
export function returningTargets(read: (key: string) => string | null): ReturningTargets {
  const safe = (key: string) => {
    try {
      return read(key);
    } catch {
      return null;
    }
  };
  return { plan: hasRows(safe(PLAN_KEY)), journal: hasRows(safe(JOURNAL_KEY)) };
}

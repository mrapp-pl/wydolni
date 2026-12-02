// Publiczna mapa rozwoju (/roadmapa): pozycje w czterech kolumnach, tylko do odczytu. Czyste dane i walidacja.
// Zasady treści (decyzja właściciela 30.11): bez obietnic terminów, „planujemy”, nie „będzie”, bez numerów zgłoszeń
// i danych osobowych. Treść zatwierdza właściciel przy scaleniu PR-a.

export const ROADMAP_STATUSES = ["idea", "planned", "doing", "done"] as const;
export type RoadmapStatus = (typeof ROADMAP_STATUSES)[number];

export type RoadmapItem = {
  /** Unikalny slug. */
  id: string;
  status: RoadmapStatus;
  title: string;
  /** Jedno zdanie: co to da użytkownikowi. */
  summary: string;
  /** Numer zgłoszenia na GitHubie (tylko do linku „Zagłosuj 👍”; nie trafia do tekstu). Pole opcjonalne. */
  issue?: number;
};

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// Numer zgłoszenia, e-mail, rok/miesiąc jako termin („w grudniu”, „do końca roku”, „Q1”).
const FORBIDDEN: readonly [RegExp, string][] = [
  [/#\d+/, "numer zgłoszenia"],
  [/\S+@\S+\.\S+/, "adres e-mail"],
  [/\b(?:Q[1-4]|do końca roku|w styczniu|w lutym|w marcu|w kwietniu|w maju|w czerwcu|w lipcu|w sierpniu|we wrześniu|w październiku|w listopadzie|w grudniu)\b/i, "termin"],
  [/\bbędzie\b|\bbędą\b|\bobiecujemy\b/i, "obietnica („planujemy”, nie „będzie”)"],
];

/** Lista błędów w danych (pusta = poprawne). */
export function validateRoadmap(items: readonly RoadmapItem[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const where = item.id || "(bez id)";
    if (!ID.test(item.id)) errors.push(`${where}: id musi być slugiem a-z, 0-9, „-”`);
    if (seen.has(item.id)) errors.push(`${where}: duplikat id`);
    seen.add(item.id);
    if (!ROADMAP_STATUSES.includes(item.status)) errors.push(`${where}: nieznany status „${String(item.status)}”`);
    if (!item.title.trim()) errors.push(`${where}: pusty tytuł`);
    if (!item.summary.trim()) errors.push(`${where}: puste podsumowanie`);
    if (item.issue !== undefined && (!Number.isInteger(item.issue) || item.issue < 1)) errors.push(`${where}: zgłoszenie musi być dodatnią liczbą całkowitą`);
    for (const [pattern, label] of FORBIDDEN) {
      if (pattern.test(`${item.title} ${item.summary}`)) errors.push(`${where}: niedozwolone w treści — ${label}`);
    }
  }
  return errors;
}

/** Pozycje pogrupowane wg statusu, w kolejności kolumn; kolejność wewnątrz kolumny jak w pliku. */
export function roadmapColumns(items: readonly RoadmapItem[]): { status: RoadmapStatus; items: RoadmapItem[] }[] {
  return ROADMAP_STATUSES.map((status) => ({ status, items: items.filter((i) => i.status === status) }));
}

const REPO_ISSUES = "https://github.com/mrapp-pl/wydolni/issues";

/** Link do zgłoszenia, pod którym można dać 👍 (publiczne konto GitHub); `null`, gdy pozycja nie ma zgłoszenia. */
export function roadmapIssueUrl(item: Pick<RoadmapItem, "issue">): string | null {
  return item.issue === undefined ? null : `${REPO_ISSUES}/${item.issue}`;
}

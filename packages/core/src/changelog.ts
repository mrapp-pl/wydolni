import { isIsoDate } from "./calendar";

// „Co weszło od was”: lista zmian dla użytkowników (strona /zmiany). Czyste dane i walidacja — bez I/O i UI.
// Wpisy dodaje się w `changelog.data.ts` w zwykłym PR-ze; właściciel zatwierdza je przy scaleniu (#90).

export type ChangelogEntry = {
  /** Unikalny identyfikator wpisu (slug), np. `2026-11-30-narzedzia`. */
  id: string;
  /** Dzień `YYYY-MM-DD`. */
  date: string;
  title: string;
  /** Jedno zdanie: co to zmienia dla użytkownika. */
  summary: string;
  /** Krótkie punkty (prostym językiem, bez numerów zgłoszeń). */
  points: readonly string[];
  /** Zmiana wzięła się ze zgłoszenia lub głosu użytkowników. */
  fromUsers: boolean;
  /**
   * Podpis zgłaszającego. TYLKO za jego jawną zgodą i tylko przy `fromUsers`; bez zgody pole zostaje puste
   * (strona pokazuje wtedy „od społeczności”).
   */
  credit?: string;
  /** Numer zgłoszenia (pomysłu) biegaczy, z którego wzięła się zmiana. Bez loginów i imion; wymaga `fromUsers`. */
  idea?: number;
};

/** Adres zgłoszenia w repozytorium (publiczne). */
export const IDEA_ISSUE_BASE_URL = "https://github.com/mrapp-pl/wydolni/issues";

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Lista błędów w danych (pusta = poprawne). Sprawdza id, daty, teksty, duplikaty i podpis bez `fromUsers`. */
export function validateChangelog(entries: readonly ChangelogEntry[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const entry of entries) {
    const where = entry.id || "(bez id)";
    if (!ID.test(entry.id)) errors.push(`${where}: id musi być slugiem a-z, 0-9, „-”`);
    if (seen.has(entry.id)) errors.push(`${where}: duplikat id`);
    seen.add(entry.id);
    if (!isIsoDate(entry.date)) errors.push(`${where}: data „${entry.date}” nie jest dniem YYYY-MM-DD`);
    if (!entry.title.trim()) errors.push(`${where}: pusty tytuł`);
    if (!entry.summary.trim()) errors.push(`${where}: puste podsumowanie`);
    if (entry.points.some((p) => !p.trim())) errors.push(`${where}: pusty punkt`);
    if (entry.credit !== undefined && !entry.fromUsers) errors.push(`${where}: podpis wymaga fromUsers`);
    if (entry.idea !== undefined && !(Number.isInteger(entry.idea) && entry.idea > 0)) errors.push(`${where}: idea musi być dodatnim numerem zgłoszenia`);
    if (entry.idea !== undefined && !entry.fromUsers) errors.push(`${where}: idea wymaga fromUsers`);
    if (entry.credit !== undefined && !entry.credit.trim()) errors.push(`${where}: pusty podpis`);
  }
  const ideas = entries.flatMap((e) => (e.idea === undefined ? [] : [e.idea]));
  for (const idea of new Set(ideas.filter((n, i) => ideas.indexOf(n) !== i))) errors.push(`zgłoszenie #${idea} użyte w kilku wpisach`);
  return errors;
}

/** Adres zgłoszenia pomysłu dla wpisu albo `null`, gdy wpis nie ma pola `idea`. */
export function ideaUrl(entry: Pick<ChangelogEntry, "idea">): string | null {
  return entry.idea === undefined ? null : `${IDEA_ISSUE_BASE_URL}/${entry.idea}`;
}

/** Od najnowszych; przy tej samej dacie zachowuje kolejność z pliku. Nie zmienia wejścia. */
export function sortChangelog(entries: readonly ChangelogEntry[]): ChangelogEntry[] {
  return entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => (a.entry.date < b.entry.date ? 1 : a.entry.date > b.entry.date ? -1 : a.index - b.index))
    .map(({ entry }) => entry);
}

/** Wpisy starsze niż `latest` najnowszych, pogrupowane miesiącami (`YYYY-MM`, od najnowszego). Nie gubi żadnego wpisu. */
export function splitChangelog(
  entries: readonly ChangelogEntry[],
  latest = 10,
): { latest: ChangelogEntry[]; older: { month: string; entries: ChangelogEntry[] }[] } {
  const sorted = sortChangelog(entries);
  const older: { month: string; entries: ChangelogEntry[] }[] = [];
  for (const entry of sorted.slice(latest)) {
    const month = entry.date.slice(0, 7);
    const last = older[older.length - 1];
    if (last && last.month === month) last.entries.push(entry);
    else older.push({ month, entries: [entry] });
  }
  return { latest: sorted.slice(0, latest), older };
}

/** Najnowsze wpisy ze zmianami, które wzięły się ze zgłoszeń użytkowników (do sekcji na /pomoz). Nie zmienia wejścia. */
export function userDrivenChanges(entries: readonly ChangelogEntry[], limit = 10): ChangelogEntry[] {
  return sortChangelog(entries.filter((e) => e.fromUsers)).slice(0, Math.max(0, limit));
}

/** Data ostatniej zmiany listy (do mapy strony); `null`, gdy lista jest pusta. */
export function changelogUpdatedAt(entries: readonly ChangelogEntry[]): string | null {
  return sortChangelog(entries)[0]?.date ?? null;
}

/**
 * Czy lista ma wpis nowszy niż ostatnia wizyta na /zmiany (`YYYY-MM-DD`).
 * Bez wpisów albo przy niepoprawnej dacie → `false`; bez zapisanej wizyty (`null`/niepoprawna) → `true`, gdy są wpisy.
 */
export function hasUnseenChangelog(newestDate: string | null, lastSeen: string | null): boolean {
  if (!newestDate || !isIsoDate(newestDate)) return false;
  if (!lastSeen || !isIsoDate(lastSeen)) return true;
  return newestDate > lastSeen;
}

const xmlEscape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

export type ChangelogFeedOptions = {
  /** Adres witryny bez końcowego „/”, np. `https://www.wydolni.pl`. */
  baseUrl: string;
  title: string;
  description: string;
  /** Ile najnowszych wpisów trafia do kanału (domyślnie 30). */
  limit?: number;
  /** Etykieta przy linku do pomysłu (z plików tłumaczeń). */
  ideaLabel?: string;
};

/**
 * Kanał RSS 2.0 z listy zmian (`/zmiany/rss.xml`). Każdy wpis ma stały `guid` (id wpisu), więc czytnik
 * nie pokaże go drugi raz. Podpis zgłaszającego trafia do kanału tylko tak samo jak na stronie — z pola `credit`.
 * Data publikacji: północ UTC dnia wpisu (kanał jest statyczny, bez godzin).
 */
export function buildChangelogRss(entries: readonly ChangelogEntry[], options: ChangelogFeedOptions): string {
  const { baseUrl, title, description, limit = 30 } = options;
  const page = `${baseUrl}/zmiany`;
  const items = sortChangelog(entries)
    .slice(0, limit)
    .map((e) => {
      const points = e.points.length > 0 ? ` ${e.points.join(" · ")}` : "";
      const idea = ideaUrl(e);
      const source = idea ? ` ${options.ideaLabel ?? "Z pomysłu biegaczy"}: ${idea}` : "";
      return [
        "    <item>",
        `      <title>${xmlEscape(e.title)}</title>`,
        `      <link>${page}#${e.id}</link>`,
        `      <guid isPermaLink="false">${xmlEscape(e.id)}</guid>`,
        `      <pubDate>${new Date(`${e.date}T00:00:00Z`).toUTCString()}</pubDate>`,
        `      <description>${xmlEscape(`${e.summary}${points}${source}`)}</description>`,
        "    </item>",
      ].join("\n");
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${xmlEscape(title)}</title>
    <link>${page}</link>
    <description>${xmlEscape(description)}</description>
    <language>pl-PL</language>
    <atom:link href="${page}/rss.xml" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>
`;
}

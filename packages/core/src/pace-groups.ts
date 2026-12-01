// Podział na grupy tempa z wklejonej listy wyników (#978), np. 30 czasów z testu 3 km.
// Czyste funkcje, bez zapisu: imiona istnieją tylko w pamięci wywołującego (nigdy w URL, logach ani analityce).
// Import: `@wydolni/core/pace-groups`. Parser nie rzuca wyjątków — błędne wiersze wracają z numerem linii.

import { formatDuration, formatPace, paceFrom, parseDuration } from "./time";

export const PACE_GROUPS_MAX_ROWS = 500;
export const PACE_GROUPS_MIN = 2;
export const PACE_GROUPS_MAX = 5;
/** Dopuszczalny czas wyniku: 30 s … 10 h. */
export const RESULT_MIN_S = 30;
export const RESULT_MAX_S = 36000;
export const MAX_NAME_LENGTH = 60;
const LABELS = ["A", "B", "C", "D", "E"] as const;

export interface ResultRow {
  /** numer linii we wklejonym tekście (od 1) */
  line: number;
  name: string | null;
  seconds: number;
}

export type ResultRowIssue = "no_time" | "bad_time" | "out_of_range" | "too_many_rows";

export interface ParsedResultList {
  rows: ResultRow[];
  errors: { line: number; text: string; issue: ResultRowIssue }[];
}

// czas: h:mm:ss albo mm:ss (z opcjonalnym ułamkiem sekundy), dwukropek obowiązkowy — „750” byłoby niejednoznaczne
const TIME_TOKEN = /(\d{1,2}:\d{1,2}(?::\d{1,2})?(?:[.,]\d+)?)\s*$/;

/** mm:ss i h:mm:ss: sekundy i (przy godzinach) minuty muszą być < 60 — „12:99” to błąd, nie 13:39. */
function clockParts(token: string): boolean {
  const parts = token.split(":");
  return parts.slice(1).every((p) => Number(p) < 60);
}

/**
 * Wklejona lista → wiersze. Akceptuje „imię; 12:34”, „imię<TAB>12:34”, „imię 12:34” i same czasy;
 * puste linie pomija; przecinek lub kropka przy ułamku sekundy. Błędny wiersz trafia do `errors`, reszta jest czytana.
 */
export function parseResultList(text: string): ParsedResultList {
  const rows: ResultRow[] = [];
  const errors: ParsedResultList["errors"] = [];
  const lines = text.split(/\r\n|\r|\n/);
  let count = 0;
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i]!.trim();
    if (raw === "") continue;
    const line = i + 1;
    if (++count > PACE_GROUPS_MAX_ROWS) {
      errors.push({ line, text: raw.slice(0, MAX_NAME_LENGTH), issue: "too_many_rows" });
      continue;
    }
    const m = TIME_TOKEN.exec(raw);
    if (!m) {
      errors.push({ line, text: raw.slice(0, MAX_NAME_LENGTH), issue: /\d/.test(raw) ? "bad_time" : "no_time" });
      continue;
    }
    const token = m[1]!.replace(",", ".");
    const seconds = clockParts(token) ? parseDuration(token) : null;
    if (seconds === null) {
      errors.push({ line, text: raw.slice(0, MAX_NAME_LENGTH), issue: "bad_time" });
      continue;
    }
    if (seconds < RESULT_MIN_S || seconds > RESULT_MAX_S) {
      errors.push({ line, text: raw.slice(0, MAX_NAME_LENGTH), issue: "out_of_range" });
      continue;
    }
    const name = raw
      .slice(0, m.index)
      .replace(/[\s;,\t:|-]+$/, "")
      .trim()
      .slice(0, MAX_NAME_LENGTH);
    rows.push({ line, name: name === "" ? null : name, seconds });
  }
  return { rows, errors };
}

export interface PaceGroup {
  label: string;
  /** od najszybszych; w grupie od najszybszego do najwolniejszego */
  members: ResultRow[];
  fastestS: number;
  slowestS: number;
  medianS: number;
  /** tempo grupy (mediana ÷ dystans), tylko gdy podano dystans */
  paceSPerKm: number | null;
  paceLabel: string | null;
}

export type SplitMode = { kind: "equal" } | { kind: "thresholds"; thresholdsS: readonly number[] };

export interface SplitOptions {
  groups: number;
  mode?: SplitMode;
  /** dystans testu w km — wtedy grupy dostają tempo */
  distanceKm?: number;
}

function median(sorted: readonly number[]): number {
  const n = sorted.length;
  return n % 2 === 1 ? sorted[(n - 1) / 2]! : (sorted[n / 2 - 1]! + sorted[n / 2]!) / 2;
}

function toGroup(label: string, members: ResultRow[], distanceKm?: number): PaceGroup {
  const times = members.map((r) => r.seconds);
  const med = median(times);
  const pace = distanceKm !== undefined ? paceFrom(med, distanceKm) : null;
  return {
    label,
    members,
    fastestS: times[0]!,
    slowestS: times.at(-1)!,
    medianS: med,
    paceSPerKm: pace,
    paceLabel: pace === null ? null : formatPace(pace),
  };
}

/**
 * Podział wyników na 2–5 grup, od najszybszej (A). „equal” — grupy równoliczne (nadwyżka do pierwszych grup);
 * „thresholds” — progi czasu rosnąco (liczba progów = grupy − 1; wynik ≤ progu trafia do szybszej grupy), puste grupy pomijane.
 * Remisy zachowują kolejność z listy. Zwraca null przy złych opcjach lub pustej liście.
 */
export function splitIntoPaceGroups(rows: readonly ResultRow[], options: SplitOptions): PaceGroup[] | null {
  const g = options.groups;
  if (!Number.isInteger(g) || g < PACE_GROUPS_MIN || g > PACE_GROUPS_MAX || rows.length === 0) return null;
  if (options.distanceKm !== undefined && !(options.distanceKm > 0)) return null;
  const sorted = [...rows].sort((a, b) => a.seconds - b.seconds);
  const buckets: ResultRow[][] = Array.from({ length: g }, () => []);
  const mode = options.mode ?? { kind: "equal" };
  if (mode.kind === "equal") {
    const base = Math.floor(sorted.length / g);
    const extra = sorted.length % g;
    let at = 0;
    for (let i = 0; i < g; i++) {
      const size = base + (i < extra ? 1 : 0);
      buckets[i] = sorted.slice(at, at + size);
      at += size;
    }
  } else {
    const t = mode.thresholdsS;
    if (t.length !== g - 1 || t.some((x, i) => !Number.isFinite(x) || (i > 0 && x <= t[i - 1]!))) return null;
    for (const r of sorted) {
      const idx = t.findIndex((x) => r.seconds <= x);
      buckets[idx === -1 ? g - 1 : idx]!.push(r);
    }
  }
  return buckets.filter((b) => b.length > 0).map((b, i) => toGroup(LABELS[i]!, b, options.distanceKm));
}

export interface PaceGroupsTextLabels {
  /** nagłówek grupy, np. „Grupa A” */
  group: (label: string) => string;
  /** „tempo z testu” — dopisywane do tempa grupy */
  pace: (paceLabel: string) => string;
  /** nazwa zastępcza dla wiersza bez imienia */
  noName: (line: number) => string;
}

/**
 * Skład grup jako zwykły tekst do wklejenia w WhatsApp/SMS: nagłówek grupy (z tempem), potem „imię — czas”,
 * grupy rozdzielone pustą linią. Etykiety przychodzą z zewnątrz (tłumaczenia) — core nie zna języka UI.
 */
export function formatPaceGroupsText(groups: readonly PaceGroup[], labels: PaceGroupsTextLabels): string {
  return groups
    .map((g) => {
      const head = g.paceLabel ? `${labels.group(g.label)} (${labels.pace(g.paceLabel)})` : labels.group(g.label);
      const lines = g.members.map((m) => `${m.name ?? labels.noName(m.line)} — ${formatDuration(m.seconds)}`);
      return [head, ...lines].join("\n");
    })
    .join("\n\n");
}

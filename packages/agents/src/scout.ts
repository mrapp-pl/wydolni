// Zwiadowca (część deterministyczna): pobiera kanały RSS z sources.json i zapisuje do content/inbox
// tylko metadane (nazwa źródła, tytuł jako tekst linku, adres, data). Pole `note` (1–2 zdania własnymi słowami)
// uzupełnia agent-redaktor (Claude Code) — skrypt NIE zapisuje opisów ani treści z kanału, tylko ich odcisk.

import { join } from "node:path";
import { isIsoDate, warsawDate } from "./date";
import { parseFeed } from "./feed";
import { fnv1a, makeFingerprint } from "./fingerprint";
import { createPoliteFetcher, type FetchLike } from "./http";
import { normalizeUrl } from "./markdown";
import { contentPaths, readJson, saveFingerprint, writeJson, type ContentPaths } from "./repo";
import { blockedHosts, type SourcesFile } from "./sources";

export type InboxItem = {
  id: string;
  source: string;
  sourceName: string;
  /** Tytuł źródła — wolno go użyć wyłącznie jako tekstu linku w „Źródłach”. */
  title: string;
  url: string;
  published: string | null;
  /** 1–2 zdania własnymi słowami (fakty: kto, co, kiedy, wynik) — wpisuje agent, nie skrypt. */
  note: string | null;
};

export type InboxSourceStatus = { id: string; status: "ok" | "skipped" | "error"; reason?: string; items: number };

export type Inbox = {
  window: { since: string; until: string };
  generated: string;
  sources: InboxSourceStatus[];
  items: InboxItem[];
};

/** Poprzedni pełny tydzień pon–niedz. względem dnia `today` (YYYY-MM-DD). */
export function previousWeek(today: string): { since: string; until: string } {
  const [y, m, d] = today.split("-").map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  const dow = (date.getUTCDay() + 6) % 7; // 0 = poniedziałek
  const monday = new Date(date.getTime() - (dow + 7) * 86400000);
  const sunday = new Date(monday.getTime() + 6 * 86400000);
  const iso = (x: Date) => x.toISOString().slice(0, 10); // daty UTC bez strefy — bezpieczne
  return { since: iso(monday), until: iso(sunday) };
}

export type ScoutOptions = {
  sources: SourcesFile;
  since: string;
  until: string;
  only?: string[];
  paths?: ContentPaths;
  fetchImpl?: FetchLike;
  dryRun?: boolean;
  log?: (line: string) => void;
};

export async function runScout(options: ScoutOptions): Promise<{ file: string; inbox: Inbox }> {
  const { sources, since, until } = options;
  if (!isIsoDate(since) || !isIsoDate(until)) throw new Error("--since/--until w formacie RRRR-MM-DD");
  const paths = options.paths ?? contentPaths();
  const log = options.log ?? (() => {});
  const fetcher = createPoliteFetcher({
    userAgent: sources.userAgent,
    robotsToken: sources.robotsToken,
    blockedHosts: blockedHosts(sources),
    fetchImpl: options.fetchImpl,
  });
  const file = join(paths.inbox, `${since}_${until}.json`);
  const previous = readJson<Inbox>(file);
  const notes = new Map((previous?.items ?? []).map((i) => [normalizeUrl(i.url), i.note]));
  const statuses: InboxSourceStatus[] = [];
  const items: InboxItem[] = [];
  const today = warsawDate();

  for (const source of sources.sources) {
    if (options.only && !options.only.includes(source.id)) continue;
    if (source.fetch !== "rss" || !source.feed) {
      statuses.push({ id: source.id, status: "skipped", reason: source.fetch === "none" ? "wykluczone (fetch: none)" : "bez RSS — tylko wyszukiwanie", items: 0 });
      continue;
    }
    const res = await fetcher.get(source.feed);
    if (!res.ok) {
      statuses.push({ id: source.id, status: "error", reason: res.reason, items: 0 });
      log(`✗ ${source.name}: ${res.reason}`);
      continue;
    }
    let feedItems;
    try {
      feedItems = parseFeed(res.body);
    } catch (error) {
      statuses.push({ id: source.id, status: "error", reason: `niepoprawny kanał: ${(error as Error).message}`, items: 0 });
      continue;
    }
    const inWindow = feedItems.filter((i) => i.url && i.published && i.published >= since && i.published <= until);
    for (const item of inWindow) {
      items.push({
        id: fnv1a(normalizeUrl(item.url)).toString(16).padStart(8, "0"),
        source: source.id,
        sourceName: source.name,
        title: item.title,
        url: item.url,
        published: item.published,
        note: notes.get(normalizeUrl(item.url)) ?? null,
      });
      // Odcisk (skróty n-gramów) z opisu/treści kanału — sam tekst nie trafia na dysk.
      if (!options.dryRun && item.text.length > 0) saveFingerprint(makeFingerprint(item.url, item.text, today), paths);
    }
    statuses.push({ id: source.id, status: "ok", items: inWindow.length });
    log(`✓ ${source.name}: ${inWindow.length} z ${feedItems.length} pozycji w oknie ${since}–${until}`);
  }

  items.sort((a, b) => (b.published ?? "").localeCompare(a.published ?? "") || a.source.localeCompare(b.source));
  const inbox: Inbox = { window: { since, until }, generated: new Date().toISOString(), sources: statuses, items };
  if (!options.dryRun) writeJson(file, inbox);
  return { file, inbox };
}

// Personal exercise library (plan: docs/plans/strength-training.md §6): the athlete's or coach's own list of
// exercises with video links, pasted once from a spreadsheet and reused when writing plans.
// Not re-exported from the package index: import from "@wydolni/core/strength-library".
import { matchExercise, searchForm, stem, suggestExercises } from "./strength-catalog";
import { safeVideoUrl } from "./strength-paste";

export interface LibraryEntryInput {
  name: string;
  videoUrl: string;
  group: string;
  catalogKey: string | null;
}

export interface LibraryEntry extends LibraryEntryInput {
  id: string;
}

const HEADER_NAMES = new Set(["cwiczenie", "cwiczenia", "nazwa", "exercise", "name"]);
const URL_IN_TEXT = /https?:\/\/\S+/i;

/**
 * Reads a pasted list, one exercise per line. Tab-separated cells (a spreadsheet copy): the cell with a link is the
 * video, the first other cell the name, the next one the group. Without tabs the link may follow the name after a
 * space, dash or colon. A line with only a group name in brackets ("[Łydka]") or ending with ":" sets the group for
 * the lines below. Header rows and empty lines are skipped; a repeated name keeps the last line.
 */
export function parseExerciseList(text: string): LibraryEntryInput[] {
  const out = new Map<string, LibraryEntryInput>();
  let group = "";
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === "" || line.startsWith("#")) continue;
    const heading = /^\[(.+)\]$/.exec(line) ?? (line.includes("\t") || URL_IN_TEXT.test(line) ? null : /^(.+):$/.exec(line));
    if (heading) {
      group = heading[1]!.trim();
      continue;
    }
    let name = "";
    let link = "";
    let cellGroup = "";
    if (line.includes("\t")) {
      const words: string[] = [];
      for (const cell of line.split("\t").map((c) => c.trim()).filter(Boolean)) {
        if (link === "" && safeVideoUrl(cell)) link = cell;
        else words.push(cell);
      }
      name = words[0] ?? "";
      cellGroup = words[1] ?? "";
    } else {
      const m = URL_IN_TEXT.exec(line);
      if (m && safeVideoUrl(m[0])) {
        link = m[0];
        name = (line.slice(0, m.index) + " " + line.slice(m.index + m[0].length)).replace(/[\s:;,|–—-]+$/, "").replace(/\s+/g, " ").trim();
      } else name = line;
    }
    if (name === "" || HEADER_NAMES.has(searchForm(name))) continue;
    const entry: LibraryEntryInput = {
      name,
      videoUrl: safeVideoUrl(link) ?? "",
      group: cellGroup || group,
      catalogKey: matchExercise(name)?.key ?? null,
    };
    const key = searchForm(name);
    out.delete(key); // keep the order of the last occurrence
    out.set(key, entry);
  }
  return [...out.values()];
}

/** The library entry for an exercise name: same catalog exercise, otherwise the same name (normalised). */
export function findLibraryEntry<T extends LibraryEntryInput>(
  entries: readonly T[],
  name: string,
  catalogKey: string | null = matchExercise(name)?.key ?? null,
): T | null {
  const q = searchForm(name);
  if (q === "") return null;
  return entries.find((e) => searchForm(e.name) === q) ?? (catalogKey ? entries.find((e) => e.catalogKey === catalogKey) : undefined) ?? null;
}

/** Library entries whose name contains every query word (Polish endings tolerated), names starting with the query first. */
export function suggestFromLibrary<T extends LibraryEntryInput>(query: string, entries: readonly T[], limit = 5): T[] {
  const q = searchForm(query);
  if (q === "" || limit <= 0) return [];
  const words = q.split(" ").map(stem);
  return entries
    .map((entry, order) => ({ entry, order, name: searchForm(entry.name) }))
    .filter(({ name }) => words.every((w) => name.includes(w)))
    .sort((a, b) => Number(b.name.startsWith(q)) - Number(a.name.startsWith(q)) || a.order - b.order)
    .slice(0, limit)
    .map(({ entry }) => entry);
}

/** One exercise offered when adding several to a session at once: from the own library or from the app catalog. */
export interface PickOption {
  /** Stable while the list changes: `lib:<entry id>` or `cat:<catalog key>`. */
  id: string;
  name: string;
  catalogKey: string | null;
  videoUrl: string;
  /** The library group, or the English catalog name. */
  detail: string;
  source: "library" | "catalog";
}

/**
 * What the picker offers: with no query the whole library; with a query the matching library entries, then catalog
 * exercises the library does not already have (a catalog exercise gets the library video when one matches).
 */
export function pickerOptions<T extends LibraryEntry>(
  query: string,
  library: readonly T[],
  limit = 40,
): { library: PickOption[]; catalog: PickOption[] } {
  const searching = searchForm(query) !== "";
  const own: PickOption[] = (searching ? suggestFromLibrary(query, library, limit) : library).map((e) => ({
    id: `lib:${e.id}`, name: e.name, catalogKey: e.catalogKey, videoUrl: e.videoUrl, detail: e.group, source: "library",
  }));
  if (!searching) return { library: own, catalog: [] };
  const ownKeys = new Set(own.map((e) => e.catalogKey).filter((k): k is string => k !== null));
  const catalog: PickOption[] = suggestExercises(query, limit)
    .filter((e) => !ownKeys.has(e.key))
    .map((e) => ({
      id: `cat:${e.key}`, name: e.namePl, catalogKey: e.key,
      videoUrl: findLibraryEntry(library, e.namePl, e.key)?.videoUrl ?? "", detail: e.nameEn, source: "catalog",
    }));
  return { library: own, catalog };
}

/** Options grouped by their library group in order of first appearance; options without a group go under `noGroup`. */
export function groupPickOptions(options: readonly PickOption[], noGroup: string): Array<{ group: string; options: PickOption[] }> {
  const groups = new Map<string, PickOption[]>();
  for (const o of options) {
    const key = o.detail.trim() || noGroup;
    groups.set(key, [...(groups.get(key) ?? []), o]);
  }
  return [...groups].map(([group, list]) => ({ group, options: list }));
}

/** Adds or removes one option, keeping the order in which options were ticked. */
export function togglePick(picked: readonly PickOption[], option: PickOption, on: boolean): PickOption[] {
  const has = picked.some((p) => p.id === option.id);
  if (on) return has ? [...picked] : [...picked, option];
  return picked.filter((p) => p.id !== option.id);
}

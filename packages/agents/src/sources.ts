// Lista źródeł agentów (`packages/agents/sources.json`) ze schematem.

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { hostOf } from "./markdown";

export const sourceKindSchema = z.enum(["primary", "portal", "media", "shoes", "research"]);

export const sourceSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(2),
  /** primary = źródło pierwotne (federacja, organizator); portal = polski serwis biegowy (konkurencja). */
  kind: sourceKindSchema,
  lang: z.enum(["pl", "en"]),
  homepage: z.url(),
  /** rss = zwiadowca pobiera kanał; search = tylko wyszukiwanie i ręczny odczyt; none = nie pobieramy wcale. */
  fetch: z.enum(["rss", "search", "none"]),
  feed: z.url().optional(),
  roles: z.array(z.enum(["zwiadowca", "badacz-metod", "analityk-butow", "kronikarz-wynikow"])).min(1),
  notes: z.string(),
});

export const sourcesFileSchema = z.object({
  checked: z.string(),
  userAgent: z.string().min(10),
  /** Token produktu do robots.txt (np. „WydolniBot”). */
  robotsToken: z.string().min(3),
  sources: z.array(sourceSchema).min(1),
});

export type Source = z.infer<typeof sourceSchema>;
export type SourcesFile = z.infer<typeof sourcesFileSchema>;

/** Ścieżka liczona leniwie (w bundlu Next import.meta.url nie wskazuje pakietu — web importuje JSON). */
const sourcesPath = () => join(dirname(fileURLToPath(import.meta.url)), "..", "sources.json");

export function loadSources(path = sourcesPath()): SourcesFile {
  return parseSources(JSON.parse(readFileSync(/*turbopackIgnore: true*/ path, "utf8")));
}

/** Walidacja zawartości sources.json (web importuje plik JSON bezpośrednio). */
export function parseSources(data: unknown): SourcesFile {
  const parsed = sourcesFileSchema.parse(data);
  const ids = new Set<string>();
  for (const source of parsed.sources) {
    if (ids.has(source.id)) throw new Error(`sources.json: powtórzone id „${source.id}”`);
    ids.add(source.id);
    if (source.fetch === "rss" && !source.feed) throw new Error(`sources.json: „${source.id}” ma fetch=rss bez feed`);
  }
  return parsed;
}

/** Hosty polskich portali biegowych (konkurencja) — do bramek „bez lustra” i „najpierw źródło pierwotne”. */
export function portalHosts(file: SourcesFile): string[] {
  return file.sources.filter((s) => s.kind === "portal").flatMap((s) => hostOf(s.homepage) ?? []);
}

/** Hosty, których nie pobieramy wcale (fetch = none). */
export function blockedHosts(file: SourcesFile): string[] {
  return file.sources.filter((s) => s.fetch === "none").flatMap((s) => hostOf(s.homepage) ?? []);
}

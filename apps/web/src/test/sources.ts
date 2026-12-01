import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

interface SourceOptions {
  /** Tylko pliki `.tsx` (domyślnie `.ts` i `.tsx`). */
  tsxOnly?: boolean;
  /** Dołącz też pliki testowe (domyślnie pomijane). */
  includeTests?: boolean;
}

/** Rekurencyjna lista plików źródłowych TS/TSX pod `dir` — wspólny pomocnik testów „zapadkowych”. */
export function sources(dir: string, { tsxOnly = false, includeTests = false }: SourceOptions = {}): string[] {
  const ext = tsxOnly ? /\.tsx$/ : /\.tsx?$/;
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path, { tsxOnly, includeTests });
    if (!ext.test(name)) return [];
    return includeTests || !/\.test\./.test(name) ? [path] : [];
  });
}

// Running tracks directory (#438): content/bieznie/<city>/<id>.json read at build time. Server only.
// An invalid file is skipped (the core test in CI names it).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseTrack, type Track } from "@wydolni/core/track-directory";
import { contentPaths } from "@wydolni/agents/repo";

export function readTracks(dir = join(contentPaths().root, "bieznie")): Track[] {
  const tracks: Track[] = [];
  let cities: string[];
  try {
    cities = readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  } catch {
    return [];
  }
  for (const city of cities) {
    for (const file of readdirSync(join(dir, city)).filter((n) => n.endsWith(".json")).sort()) {
      try {
        const parsed = parseTrack(JSON.parse(readFileSync(join(dir, city, file), "utf8")), city, file.slice(0, -5));
        if (parsed.ok) tracks.push(parsed.track);
      } catch {
        // invalid JSON — skipped
      }
    }
  }
  return tracks;
}

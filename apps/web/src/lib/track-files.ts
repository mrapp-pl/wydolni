// Running tracks directory (#438): content/bieznie/<city>/<id>.json, bundled at build time (see catalog-files.test.ts for
// why not node:fs). Server only. A file that fails validation is skipped here; the test in CI names it.
import { parseTrack, type Track } from "@wydolni/core/track-directory";
import { fileStem, folderName, type CatalogFiles } from "./catalog-files";

const FILES: CatalogFiles = import.meta.glob("../../../../content/bieznie/*/*.json", { eager: true, import: "default" });

export function readTracks(files: CatalogFiles = FILES): Track[] {
  return Object.entries(files).flatMap(([path, data]) => {
    const parsed = parseTrack(data, folderName(path), fileStem(path));
    return parsed.ok ? [parsed.track] : [];
  });
}

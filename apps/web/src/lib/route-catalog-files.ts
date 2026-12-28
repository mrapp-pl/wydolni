// Route catalogue (#346): content/trasy/<city>/<id>.json, bundled at build time (see catalog-files.test.ts for why not
// node:fs). Server only. A file that fails validation is skipped here; the validator in CI names it.
import { parseRoute, type RouteEntry } from "@wydolni/core/route-catalog";
import type { CatalogFiles } from "./catalog-files";

const FILES: CatalogFiles = import.meta.glob("../../../../content/trasy/*/*.json", { eager: true, import: "default" });

export function readRouteCatalog(files: CatalogFiles = FILES): RouteEntry[] {
  return Object.values(files).flatMap((data) => {
    const parsed = parseRoute(data);
    return parsed.ok ? [parsed.route] : [];
  });
}

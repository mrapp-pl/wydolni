/**
 * Catalogue JSON files from `content/`, keyed by path (the shape of an eager `import.meta.glob`).
 * The glob makes the files part of the server bundle, so routes rendered at request time (`/sitemap.xml`, calendar feeds)
 * and pages re-rendered after cache expiry see the same data as the build. The deployed functions do not contain `content/`.
 */
export type CatalogFiles = Record<string, unknown>;

/** `…/poznan/stadium.json` → `stadium`. */
export const fileStem = (path: string): string => path.slice(path.lastIndexOf("/") + 1).replace(/\.json$/, "");

/** `…/poznan/stadium.json` → `poznan`. */
export const folderName = (path: string): string => path.split("/").at(-2) ?? "";

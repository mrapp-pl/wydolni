// Where the text of a public content page lives in the repository, so a visitor can open "Edit on GitHub" in two clicks.
// Only sections whose source is a single known file are mapped; the test checks every mapped path exists.

const REPO_EDIT_BASE = "https://github.com/mrapp-pl/wydolni/edit/main/";

/** Guides whose texts are not in `pl-guides.ts`. */
const GUIDE_SOURCE_OVERRIDES: Readonly<Record<string, string>> = {
  "regeneracja-po-zawodach": "packages/ui-tokens/src/i18n/pl-recovery.ts",
  "trasa-biegu-gorskiego": "packages/ui-tokens/src/i18n/pl-trailguide.ts",
};

const GUIDES_SOURCE = "packages/ui-tokens/src/i18n/pl-guides.ts";
const GLOSSARY_SOURCE = "packages/core/src/glossary.ts";

/** Repo-relative file with the text of a page, or null when the page has no single source file (yet). */
export function contentSourcePath(pathname: string): string | null {
  const path = pathname.replace(/\/+$/, "");
  if (path === "/slownik" || path.startsWith("/slownik/")) return GLOSSARY_SOURCE;
  const guide = /^\/poradniki\/([a-z0-9-]+)$/.exec(path);
  if (guide) return GUIDE_SOURCE_OVERRIDES[guide[1]!] ?? GUIDES_SOURCE;
  if (path === "/poradniki") return GUIDES_SOURCE;
  return null;
}

/** GitHub "edit this file" URL for a page, or null when the page has no mapped source. */
export function editOnGithubUrl(pathname: string): string | null {
  const file = contentSourcePath(pathname);
  return file ? `${REPO_EDIT_BASE}${file}` : null;
}

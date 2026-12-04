import { RACE_TARGETS } from "@wydolni/core/race-targets";
import { PACE_TABLE_DISTANCES } from "@wydolni/core/pace-table";

// Where the text of a public content page lives in the repository, so a visitor can open "Edit on GitHub" in two clicks.
// Only sections whose source is a single known file are mapped; the test checks every mapped path exists.

const REPO_EDIT_BASE = "https://github.com/mrapp-pl/wydolni/edit/main/";

/** Guides whose texts are not in `pl-guides.ts`. */
const GUIDE_SOURCE_OVERRIDES: Readonly<Record<string, string>> = {
  "regeneracja-po-zawodach": "packages/ui-tokens/src/i18n/pl-recovery.ts",
  "trasa-biegu-gorskiego": "packages/ui-tokens/src/i18n/pl-trailguide.ts",
};

const GUIDES_SOURCE = "packages/ui-tokens/src/i18n/pl-guides.ts";
const CALC_CONTENT_SOURCE = "packages/ui-tokens/src/i18n/pl-calc-content.ts";
const GLOSSARY_SOURCE = "packages/core/src/glossary.ts";
const STATIC_PLANS_SOURCE = "packages/ui-tokens/src/i18n/pl-plans.ts";
// Variant slugs start with the base slug and a dash (kept in sync with PLAN_VARIANT_BASE by content-source.test.ts).
const PLAN_VARIANTS_SOURCE = "packages/ui-tokens/src/i18n/pl-plan-variants.ts";
const GENERATED_PLANS_SOURCE = "packages/ui-tokens/src/i18n/pl-plany.ts";
/** Plan pages with their own texts in `pl-plans.ts`; every other /plany/<slug> is generated from `pl-plany.ts`. */
const STATIC_PLAN_SLUGS: ReadonlySet<string> = new Set(["od-zera-do-5-km", "marszobieg-z-wozkiem", "powrot-po-przerwie"]);

/** /starty/<segment> routes that are not a race file. */
const RESERVED_RACE_SEGMENTS: ReadonlySet<string> = new Set(["kalendarz", "noworoczne", "majowka", "11-listopada"]);

/** Repo-relative file with the text of a page, or null when the page has no single source file (yet). */
export function contentSourcePath(pathname: string): string | null {
  const path = pathname.replace(/\/+$/, "");
  if (path === "/slownik" || path.startsWith("/slownik/")) return GLOSSARY_SOURCE;
  const guide = /^\/poradniki\/([a-z0-9-]+)$/.exec(path);
  if (guide) return GUIDE_SOURCE_OVERRIDES[guide[1]!] ?? GUIDES_SOURCE;
  if (path === "/poradniki") return GUIDES_SOURCE;
  const plan = /^\/plany\/([a-z0-9-]+)$/.exec(path);
  if (plan) {
    if (STATIC_PLAN_SLUGS.has(plan[1]!)) return STATIC_PLANS_SOURCE;
    return /^(5-km|10-km|polmaraton|maraton)-/.test(plan[1]!) ? PLAN_VARIANTS_SOURCE : GENERATED_PLANS_SOURCE;
  }
  // One file per city / race: the file name is the page slug (content/miasta/<slug>.json, content/starty/<id>.json).
  const city = /^\/bieganie\/([a-z0-9-]+)$/.exec(path);
  if (city) return `content/miasta/${city[1]}.json`;
  const race = /^\/starty\/([a-z0-9-]+)$/.exec(path);
  if (race && !RESERVED_RACE_SEGMENTS.has(race[1]!)) return `content/starty/${race[1]}.json`;
  // Goal pages and pace tables keep their Polish texts in pl-calc-content.ts; other /tempo and /tabela-tempa routes are not mapped.
  const goal = /^\/tempo\/([a-z0-9-]+)$/.exec(path);
  if (goal && RACE_TARGETS.some((r) => r.slug === goal[1])) return CALC_CONTENT_SOURCE;
  const table = /^\/tabela-tempa\/([a-z0-9-]+)$/.exec(path);
  if (table && PACE_TABLE_DISTANCES.some((d) => d.slug === table[1])) return CALC_CONTENT_SOURCE;
  return null;
}

/** GitHub "edit this file" URL for a page, or null when the page has no mapped source. */
export function editOnGithubUrl(pathname: string): string | null {
  const file = contentSourcePath(pathname);
  return file ? `${REPO_EDIT_BASE}${file}` : null;
}

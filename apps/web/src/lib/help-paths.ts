// Ścieżki pomocy bez programowania (/pomoz): linki do szablonów zgłoszeń i filtra pomysłów na GitHubie.
import { CALC_SUGGEST_URL, ISSUES_NEW_URL, RACE_SUGGEST_URL } from "./feedback-links";

const ISSUES_URL = ISSUES_NEW_URL.replace(/\/new$/, "");

export interface HelpPath {
  id: "bug" | "text" | "idea" | "calc" | "race" | "vote";
  href: string;
  /** Etykiety GitHub, na które wskazuje link (muszą istnieć w szablonach zgłoszeń). */
  labels: string[];
}

export const HELP_PATHS: HelpPath[] = [
  { id: "bug", href: `${ISSUES_NEW_URL}?template=blad.yml`, labels: ["bug"] },
  { id: "text", href: `${ISSUES_NEW_URL}?template=blad.yml&title=${encodeURIComponent("Tekst: ")}`, labels: ["bug"] },
  { id: "idea", href: `${ISSUES_NEW_URL}?template=pomysl.yml`, labels: ["idea"] },
  { id: "calc", href: CALC_SUGGEST_URL, labels: ["idea"] },
  { id: "race", href: RACE_SUGGEST_URL, labels: ["community"] },
  {
    id: "vote",
    href: `${ISSUES_URL}?q=${encodeURIComponent("is:issue is:open label:idea sort:reactions-+1-desc")}`,
    labels: ["idea"],
  },
];

const REPO_URL = "https://github.com/mrapp-pl/wydolni";

/** Contributing content by pull request (/pomoz): CONTRIBUTING anchor plus the main file to edit for each kind of content. */
export const CONTRIBUTING_PR_URL = `${REPO_URL}/blob/main/CONTRIBUTING.md#contribute-content-by-pull-request`;

export interface PrPath {
  id: "glossary" | "race" | "tempo" | "paceTable" | "guide";
  href: string;
}

export const PR_PATHS: PrPath[] = [
  { id: "glossary", href: `${REPO_URL}/blob/main/packages/core/src/glossary.ts` },
  { id: "race", href: `${REPO_URL}/blob/main/content/starty/README.md` },
  { id: "tempo", href: `${REPO_URL}/blob/main/packages/core/src/race-targets.ts` },
  { id: "paceTable", href: `${REPO_URL}/blob/main/packages/core/src/pace-table.ts` },
  { id: "guide", href: `${REPO_URL}/tree/main/apps/web/src/app/(public)/poradniki` },
];

/**
 * GitHub "create new file" page for a city file (`content/miasta/<slug>.json`). Without `json` the slug comes from the static
 * target list; with `json` (the validated output of the city builder) the file is prefilled. Nothing is sent from the app.
 */
export const newCityFileUrl = (slug: string, json?: string): string =>
  `${REPO_URL}/new/main/content/miasta?filename=${encodeURIComponent(`${slug}.json`)}${json === undefined ? "" : `&value=${encodeURIComponent(json)}`}`;

/** Recipe for city pages (README next to the files). */
export const CITY_RECIPE_URL = `${REPO_URL}/blob/main/content/miasta/README.md`;

/**
 * GitHub "create new file" page for a catalogue race with the JSON prefilled (`value`). Opens in the user's browser;
 * nothing is sent from the app. `filename` is the validated catalogue id plus `.json`.
 */
export const newRaceFileUrl = (filename: string, json: string): string =>
  `${REPO_URL}/new/main/content/starty?filename=${encodeURIComponent(filename)}&value=${encodeURIComponent(json)}`;

/** GitHub "create new file" page for a recurring run with the JSON prefilled. Opens in the user's browser; nothing is sent from the app. */
export const newRecurringFileUrl = (filename: string, json: string): string =>
  `${REPO_URL}/new/main/content/cykliczne?filename=${encodeURIComponent(filename)}&value=${encodeURIComponent(json)}`;

/** GitHub "create new file" page for a running track (`content/bieznie/<city>/<id>.json`) with the JSON prefilled. Nothing is sent from the app. */
export const newTrackFileUrl = (citySlug: string, filename: string, json: string): string =>
  `${REPO_URL}/new/main/content/bieznie/${encodeURIComponent(citySlug)}?filename=${encodeURIComponent(filename)}&value=${encodeURIComponent(json)}`;

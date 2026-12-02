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
  { id: "bug", href: `${ISSUES_NEW_URL}?template=blad.yml`, labels: ["blad"] },
  { id: "text", href: `${ISSUES_NEW_URL}?template=blad.yml&title=${encodeURIComponent("Tekst: ")}`, labels: ["blad"] },
  { id: "idea", href: `${ISSUES_NEW_URL}?template=pomysl.yml`, labels: ["pomysl"] },
  { id: "calc", href: CALC_SUGGEST_URL, labels: ["pomysl"] },
  { id: "race", href: RACE_SUGGEST_URL, labels: ["spolecznosc"] },
  {
    id: "vote",
    href: `${ISSUES_URL}?q=${encodeURIComponent("is:issue is:open label:pomysl sort:reactions-+1-desc")}`,
    labels: ["pomysl"],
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

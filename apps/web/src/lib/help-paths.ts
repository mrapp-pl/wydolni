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

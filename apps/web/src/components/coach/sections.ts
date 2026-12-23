import type { CoachHubSection } from "@wydolni/core/coach-hub";
import type { BadgeTone } from "@/components/ui/Badge";
import type { IconName } from "@/components/ui/Icon";

/** Address of a hub section (`?sekcja=`), label key and look; one place for the list badges and the hub tabs. */
export const SECTION_SLUG: Record<CoachHubSection, string> = {
  activities: "treningi",
  analysis: "analizy",
  plan: "plan",
  races: "starty",
  zones: "strefy",
  health: "zdrowie",
  nutrition: "dieta",
  strength: "silownia",
};

export const SECTION_ICON: Record<CoachHubSection, IconName> = {
  activities: "run",
  analysis: "trends",
  plan: "plan",
  races: "races",
  zones: "flame",
  health: "moon",
  nutrition: "nutrition",
  strength: "strength",
};

export const SECTION_TONE: Record<CoachHubSection, BadgeTone> = {
  activities: "move",
  analysis: "move",
  plan: "move",
  races: "move",
  zones: "move",
  health: "rest",
  nutrition: "food",
  strength: "body",
};

export const sectionFromSlug = (slug: string | null): CoachHubSection | null =>
  (Object.entries(SECTION_SLUG).find(([, s]) => s === slug)?.[0] as CoachHubSection | undefined) ?? null;

export const athleteHref = (athleteId: string, section?: CoachHubSection) =>
  `/app/trener/podopieczni/${athleteId}${section ? `?sekcja=${SECTION_SLUG[section]}` : ""}`;

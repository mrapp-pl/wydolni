import type { RaceWeekTask } from "@wydolni/core/race-week";

/** Narzędzie albo poradnik pomocny przy zadaniu (każdy adres istnieje; pilnuje tego test). */
export const RACE_WEEK_LINKS: Record<RaceWeekTask, string> = {
  pacePlan: "/narzedzia/tempo-na-trasie",
  organizer: "/poradniki/odbior-pakietu-startowego",
  morning: "/narzedzia/poranek-startu",
  kit: "/narzedzia/torba-startowa",
  bib: "/poradniki/odbior-pakietu-startowego",
  meeting: "/narzedzia/kibic-na-trasie",
  bag: "/narzedzia/torba-startowa",
  race: "/narzedzia/karta-startu",
};

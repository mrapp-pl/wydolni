import type { AvailableSessions } from "@wydolni/core/plan-availability";

/** Wybór „ile treningów zrobię w tym tygodniu”: `all` = cały plan bez zmian. */
export type SessionsChoice = "all" | `${AvailableSessions}`;

export const SESSIONS_KEY = "wydolni.plan.availableSessions";

const CHOICES: readonly SessionsChoice[] = ["all", "1", "2", "3"];

/** Wartość z pamięci przeglądarki → poprawny wybór (cokolwiek innego = cały plan). */
export function parseSessionsChoice(raw: string | null | undefined): SessionsChoice {
  return CHOICES.find((c) => c === raw) ?? "all";
}

export function choiceToSessions(choice: SessionsChoice): AvailableSessions | null {
  return choice === "all" ? null : (Number(choice) as AvailableSessions);
}

export function loadSessionsChoice(): SessionsChoice {
  try {
    return parseSessionsChoice(window.localStorage.getItem(SESSIONS_KEY));
  } catch {
    return "all";
  }
}

export function saveSessionsChoice(choice: SessionsChoice): void {
  try {
    window.localStorage.setItem(SESSIONS_KEY, choice);
  } catch {
    // brak pamięci przeglądarki — wybór działa do odświeżenia strony
  }
}

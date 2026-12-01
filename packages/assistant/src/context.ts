// Karta podopiecznego jako tekst do rozmowy z AI. Do modelu nie idzie nic, czego tu nie ma: karta jest wpisana
// przez trenera, a AI dostaje ją tylko wtedy, gdy podopieczny zgodził się na analizę z użyciem AI.

import { ageInYear } from "@wydolni/core/athlete";

/** Pola karty potrzebne do rozmowy (kształt wiersza `coach_athletes`). */
export interface AthleteCard {
  name: string;
  birth_year: number | null;
  sex: string | null;
  weight_kg: number | null;
  height_cm: number | null;
  hrmax: number | null;
  lthr: number | null;
  goal: string | null;
  notes: string | null;
  ai_consent_on: string | null;
}

/** Sesja AI jest dozwolona dopiero po odnotowaniu zgody podopiecznego (fail-closed). */
export function athleteAiAllowed(card: Pick<AthleteCard, "ai_consent_on">): boolean {
  return typeof card.ai_consent_on === "string" && card.ai_consent_on !== "";
}

/**
 * Imię do rozmowy: tylko pierwszy człon (bez nazwiska). AI nie potrzebuje pełnych danych osobowych, a trenerowi
 * imię wystarcza, żeby odpowiedź czytało się naturalnie.
 */
export function athleteFirstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "";
}

/** Tekst bloku „Dane do rozmowy” dla sesji podopiecznego. `today` = "YYYY-MM-DD". */
export function athleteContext(card: AthleteCard, today: string): string {
  const year = Number(today.slice(0, 4));
  const sex = card.sex === "female" ? "kobieta" : card.sex === "male" ? "mężczyzna" : null;
  const lines: (string | null)[] = [
    `Podopieczny: ${athleteFirstName(card.name) || "bez imienia"}`,
    card.birth_year !== null && Number.isFinite(year) ? `Wiek: ${ageInYear(card.birth_year, year)} lat (rocznik ${card.birth_year})` : null,
    sex ? `Płeć: ${sex}` : null,
    card.weight_kg !== null ? `Masa ciała: ${card.weight_kg} kg` : null,
    card.height_cm !== null ? `Wzrost: ${card.height_cm} cm` : null,
    card.hrmax !== null ? `Tętno maksymalne: ${card.hrmax}` : null,
    card.lthr !== null ? `Tętno progowe (LTHR): ${card.lthr}` : null,
    card.goal?.trim() ? `Cel: ${card.goal.trim()}` : null,
    card.notes?.trim() ? `Notatki trenera (rekordy, historia, kontuzje, dostępność):\n${card.notes.trim()}` : null,
  ];
  return lines.filter((line): line is string => line !== null).join("\n");
}

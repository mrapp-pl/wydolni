// „Torba startowa”: lista kontrolna logistyki startu (T-7, T-1, dzień startu). Pozycje to dane (id + faza),
// teksty w tłumaczeniach po id. Tylko logistyka — bez ładowania węglowodanów, suplementów i zaleceń zdrowotnych.

export type StartChecklistPhase = "t7" | "t1" | "day";
export type StartConditions = "cool" | "normal" | "hot";

export const START_CHECKLIST_PHASES: readonly StartChecklistPhase[] = ["t7", "t1", "day"];
export const START_CHECKLIST_CONDITIONS: readonly StartConditions[] = ["cool", "normal", "hot"];

export type StartChecklistItemId =
  | "package"
  | "travel"
  | "shoes-tested"
  | "gels-bought"
  | "forecast"
  | "outfit-laid"
  | "number-pins"
  | "bag-packed"
  | "watch-charged"
  | "alarm"
  | "anti-chafe"
  | "cap-sun"
  | "throwaway-layer"
  | "number"
  | "chip"
  | "id-phone"
  | "shoes-laced"
  | "gels-pocket"
  | "water"
  | "dry-clothes"
  | "foil"
  | "gloves"
  | "sunscreen"
  | "extra-water";

export interface StartChecklistItem {
  /** stabilny identyfikator (klucz tłumaczenia i odhaczenia) */
  id: StartChecklistItemId;
  phase: StartChecklistPhase;
}

interface Rule {
  id: StartChecklistItemId;
  phase: StartChecklistPhase;
  /** tylko dla dystansów od (km) */
  minKm?: number;
  /** tylko dla tych warunków; bez pola — zawsze */
  conditions?: readonly StartConditions[];
}

const RULES: readonly Rule[] = [
  { id: "package", phase: "t7" },
  { id: "travel", phase: "t7" },
  { id: "shoes-tested", phase: "t7" },
  { id: "gels-bought", phase: "t7", minKm: 15 },
  { id: "forecast", phase: "t1" },
  { id: "outfit-laid", phase: "t1" },
  { id: "number-pins", phase: "t1" },
  { id: "bag-packed", phase: "t1" },
  { id: "watch-charged", phase: "t1" },
  { id: "alarm", phase: "t1" },
  { id: "anti-chafe", phase: "t1", minKm: 15 },
  { id: "cap-sun", phase: "t1", conditions: ["hot"] },
  { id: "throwaway-layer", phase: "t1", conditions: ["cool"] },
  { id: "number", phase: "day" },
  { id: "chip", phase: "day" },
  { id: "id-phone", phase: "day" },
  { id: "shoes-laced", phase: "day" },
  { id: "gels-pocket", phase: "day", minKm: 15 },
  { id: "water", phase: "day" },
  { id: "dry-clothes", phase: "day" },
  { id: "foil", phase: "day", conditions: ["cool"] },
  { id: "gloves", phase: "day", conditions: ["cool"] },
  { id: "sunscreen", phase: "day", conditions: ["hot"] },
  { id: "extra-water", phase: "day", conditions: ["hot"] },
];

/** Pozycje listy dla dystansu (km) i warunków; zawsze w kolejności faz T-7 → T-1 → dzień startu. */
export function startChecklist(distanceKm: number, conditions: StartConditions = "normal"): StartChecklistItem[] {
  const km = Number.isFinite(distanceKm) && distanceKm > 0 ? distanceKm : 0;
  return RULES.filter(
    (r) => (r.minKm === undefined || km >= r.minKm) && (r.conditions === undefined || r.conditions.includes(conditions)),
  ).map(({ id, phase }) => ({ id, phase }));
}

/** Faza, która jest „teraz”, wg liczby dni do startu (0 = dzień startu); null dla startu w przeszłości lub braku daty. */
export function currentChecklistPhase(daysLeft: number | null): StartChecklistPhase | null {
  if (daysLeft === null || !Number.isInteger(daysLeft) || daysLeft < 0) return null;
  if (daysLeft === 0) return "day";
  return daysLeft === 1 ? "t1" : "t7";
}

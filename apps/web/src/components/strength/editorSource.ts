import type { createStrengthRepo } from "@wydolni/data/strength";

/** What the plan editor needs from a data layer: the own plan (local or synced) or a linked athlete's plan (coach). */
export type EditorSource = Pick<
  ReturnType<typeof createStrengthRepo>,
  | "listPrograms" | "load" | "history" | "library"
  | "createProgram" | "updateProgram"
  | "addSession" | "updateSession" | "removeSession" | "copySession" | "copyWeek"
  | "addPrescription" | "updatePrescription" | "removePrescription" | "reorder" | "addAccessory"
>;

/** Where the editor writes. `athlete` = a linked athlete's plan (no import of the spreadsheet, the coach's own library stays local). */
export interface EditorScope {
  source: EditorSource;
  athleteId: string | null;
}

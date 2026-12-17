// Strength session as plain text to copy or send (#2195): the plan only — no notes, coach replies or logged sets,
// because those can be personal. Uses the notation formatters, so the text reads like the session card.
import { formatLoad, formatPrescription } from "./strength-notation";
import type { StrengthPrescription } from "./strength";

export type SessionTextItem = Pick<
  StrengthPrescription,
  "position" | "exercise" | "repsText" | "sets" | "rir" | "tempo" | "restText" | "loadText" | "optional"
>;

/** One exercise: `Przysiad 3 × 8 · 60 kg · RIR 2 · przerwa 150 s`; optional ones end with `(opcjonalne)`. */
export function prescriptionLine(p: SessionTextItem): string {
  const head = formatPrescription({ repsText: p.repsText, sets: p.sets });
  const rest = formatPrescription({ repsText: "", sets: null, rir: p.rir, tempo: p.tempo, restText: p.restText });
  const details = [head, formatLoad(p.loadText), rest].filter((x) => x !== "").join(" · ");
  const name = p.exercise.trim() || "—";
  return [name, details, p.optional ? "(opcjonalne)" : ""].filter((x) => x !== "").join(" ");
}

/** `heading` (e.g. "Siła zimą · Tydz. 2 · Trening A") and numbered exercises in their order; empty session → heading only. */
export function sessionAsText(heading: string, items: readonly SessionTextItem[]): string {
  const lines = [...items].sort((a, b) => a.position - b.position).map((p, i) => `${i + 1}. ${prescriptionLine(p)}`);
  return [heading.trim(), ...lines].filter((x) => x !== "").join("\n");
}

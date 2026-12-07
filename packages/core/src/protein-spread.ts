// "Is the day's protein spread across meals?": grams per meal slot and a flag when one slot holds most of it.
// Neutral information only — no scolding, no judgement of a day that is still in progress, nothing for sparse days.

export const PROTEIN_SPREAD = {
  /** one slot holding MORE than this share of the day's protein is flagged */
  dominantShare: 0.6,
  /** fewer meal slots with logged protein than this → no flag */
  minSlots: 2,
  /** less protein than this in the whole day → no flag */
  minTotalG: 40,
} as const;

export interface ProteinSlotInput<S extends string = string> {
  /** meal slot key, e.g. "breakfast" */
  slot: S;
  proteinG: number | null | undefined;
}

export interface ProteinSlot<S extends string = string> {
  slot: S;
  proteinG: number;
  /** share of the day's protein, 0–1 */
  share: number;
}

export interface ProteinSpread<S extends string = string> {
  totalG: number;
  /** slots with protein > 0, in input order */
  slots: ProteinSlot<S>[];
  /** the slot with the most protein (first one on a tie), null when there is none */
  top: ProteinSlot<S> | null;
  /** true when one slot holds more than `dominantShare` of a finished day with enough data */
  concentrated: boolean;
}

const known = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v) && v > 0;

/**
 * Protein per meal slot (entries of the same slot are summed). `dayFinished` must be false for today: a partial day is
 * never judged, so `concentrated` stays false while the numbers are still returned.
 */
export function proteinSpread<S extends string>(entries: readonly ProteinSlotInput<S>[], dayFinished: boolean): ProteinSpread<S> {
  const bySlot = new Map<S, number>();
  for (const e of entries) {
    if (known(e.proteinG)) bySlot.set(e.slot, (bySlot.get(e.slot) ?? 0) + e.proteinG);
  }
  const totalG = [...bySlot.values()].reduce((a, b) => a + b, 0);
  const slots: ProteinSlot<S>[] = [...bySlot].map(([slot, proteinG]) => ({ slot, proteinG: Math.round(proteinG * 10) / 10, share: proteinG / totalG }));
  let top: ProteinSlot<S> | null = null;
  for (const s of slots) if (top === null || s.proteinG > top.proteinG) top = s;
  const concentrated =
    dayFinished && top !== null && slots.length >= PROTEIN_SPREAD.minSlots && totalG >= PROTEIN_SPREAD.minTotalG && top.share > PROTEIN_SPREAD.dominantShare;
  return { totalG: Math.round(totalG * 10) / 10, slots, top, concentrated };
}

// Hint for a planned long-run day (#1894): what today's readiness means for that run. Pure, advisory guidance only
// ("consider ..."), never a diagnosis. Reuses `readiness()` (recovery flags against the user's own baseline plus the
// recent-load signals); this module only decides whether to speak and how. Nothing is stored, no AI.

import { type AdaptDay, isLongDay } from "./plan-adapt";
import { type Readiness, type ReadinessReason } from "./readiness";

export type LongRunDayHintKind = "asPlanned" | "considerShortening";

export interface LongRunDayHint {
  kind: LongRunDayHintKind;
  /** Signals that moved the hint; empty for `asPlanned`. Same codes as the readiness card (UI maps them to text). */
  reasons: ReadinessReason[];
}

/** A shortening hint needs this many independent signals; one weak signal alone never changes the plan. */
export const LONG_RUN_HINT_MIN_SIGNALS = 2;

/** Today's planned session: only `kind` and the catalogue `unit` are needed to tell a long run. */
export type LongRunPlannedSession = Pick<AdaptDay, "kind" | "unit">;

/**
 * `null` unless today's planned session is a long run AND the readiness has enough data behind it
 * (`confidence: "ok"`). With two or more signals the hint is `considerShortening`, otherwise `asPlanned`.
 */
export function longRunDayHint(session: LongRunPlannedSession | null | undefined, readiness: Readiness | null | undefined): LongRunDayHint | null {
  if (!session || !readiness) return null;
  if (!isLongDay(session)) return null;
  if (readiness.confidence !== "ok") return null;
  if (readiness.reasons.length >= LONG_RUN_HINT_MIN_SIGNALS) return { kind: "considerShortening", reasons: [...readiness.reasons] };
  return { kind: "asPlanned", reasons: [] };
}

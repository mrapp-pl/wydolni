// Hint for a planned long-run day (#1894): what today's readiness means for that run. Pure, advisory guidance only
// ("consider ..."), never a diagnosis. Reuses `readiness()` (recovery flags against the user's own baseline plus the
// recent-load signals); this module only decides whether to speak and how. Nothing is stored, no AI.

import { type AdaptDay, isLongDay } from "./plan-adapt";
import { type Readiness, type ReadinessReason } from "./readiness";

export type LongRunDayHintKind = "considerMoving" | "considerShortening";

export interface LongRunDayHint {
  kind: LongRunDayHintKind;
  /**
   * Signals to list under the hint, same codes as the readiness card (UI maps them to text). Empty for
   * `considerMoving`: the card already lists them under its own "why".
   */
  reasons: ReadinessReason[];
}

/** Today's planned session: only `kind` and the catalogue `unit` are needed to tell a long run. */
export type LongRunPlannedSession = Pick<AdaptDay, "kind" | "unit">;

/**
 * `null` unless today's planned session is a long run AND the readiness has enough data behind it
 * (`confidence: "ok"`). The hint follows the verdict, never its own count of signals, so it cannot contradict the
 * sentence above it: rest -> move the run, easy -> shorten or slow it down, normal -> nothing to add.
 */
export function longRunDayHint(session: LongRunPlannedSession | null | undefined, readiness: Readiness | null | undefined): LongRunDayHint | null {
  if (!session || !readiness) return null;
  if (!isLongDay(session)) return null;
  if (readiness.confidence !== "ok") return null;
  if (readiness.verdict === "rest") return { kind: "considerMoving", reasons: [] };
  if (readiness.verdict === "easy") return { kind: "considerShortening", reasons: [...readiness.reasons] };
  return null;
}

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { RecoveryWindow } from "@wydolni/core/recovery-meal";
import type { DaySession } from "@wydolni/data/training-meals";
import { TimelineSession } from "./TrainingMeals";

const html = (sport: DaySession["sport"]) => {
  const session: DaySession = { sport, startIso: "2026-12-08T14:30:00Z", startMin: 930, durationMin: 90 };
  const window: RecoveryWindow<DaySession> = { session, startMin: 930, sessionEndMin: 1020, windowEndMin: 1260, shownEndMin: 1260 };
  return renderToStaticMarkup(<TimelineSession window={window} timed />);
};
const icon = (sport: DaySession["sport"]) => /<svg.*<\/svg>/.exec(html(sport))![0];

describe("TimelineSession icon", () => {
  it("matches the sport: runs share one, strength, cycling and swimming do not use it", () => {
    expect(icon("trail_run")).toBe(icon("run"));
    expect(icon("hike")).toBe(icon("walk"));
    expect(new Set([icon("run"), icon("walk"), icon("strength"), icon("ride"), icon("swim")]).size).toBe(5);
    expect(html("ride")).toContain("Rower 15:30–17:00");
  });
});

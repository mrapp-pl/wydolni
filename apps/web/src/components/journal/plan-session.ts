"use client";

// Glue between a logged run and the training plan: reading the link, the "no" remembered per workout and the words.

import { useCallback, useEffect, useMemo, useState } from "react";
import { plannedReps, type PlannedReps, type RepComparison } from "@wydolni/core/rep-plan";
import { parsePlanPaces } from "@wydolni/core/plan-paces";
import type { KeyValueStore } from "@wydolni/data";
import type { ActivityRow } from "@wydolni/data/activities";
import { catalogCodeFromId, planDayKm, planDayName, planDayOwnText, type PlanDayRow } from "@wydolni/data/plan";
import { createPlanLinks, type PlanLinks, type RunPlanView } from "@wydolni/data/plan-link";
import type { ProfileRepo } from "@wydolni/data/profile";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { loadAthlete } from "@/components/plan/data";
import { durationLabel } from "@/components/plan/format";
import { getStore } from "@/lib/data";
import { formatDuration, formatPace } from "./format";

const dismissKey = (activityId: string) => `wydolni:plan-match-dismissed:${activityId}`;

/** The runner said this workout is not the proposed session; we do not ask again. */
export function matchDismissed(activityId: string): boolean {
  try {
    return window.localStorage.getItem(dismissKey(activityId)) === "1";
  } catch {
    return false;
  }
}

export function rememberMatchDismissed(activityId: string) {
  try {
    window.localStorage.setItem(dismissKey(activityId), "1");
  } catch {
    // no storage (private mode): the question stays hidden until the next visit
  }
}

/** Name of a planned session: own title, catalogue name, or its amount ("8 km", "45 min"). */
export function sessionName(row: PlanDayRow): string {
  return planDayName(row) || durationLabel(row.planned_duration_s ?? 0) || t("journal.plan.unnamed");
}

export interface PlanSession extends RunPlanView {
  /** The session whose plan we compare with: linked, or an obvious one (ticked, same day) the runner has not corrected. */
  session: PlanDayRow | null;
  /** A session to ask about; null when there is nothing to ask. */
  ask: PlanDayRow | null;
}

function resolve(view: RunPlanView, activityId: string): PlanSession {
  const guess = view.linked || matchDismissed(activityId) ? null : view.guess;
  const session = view.linked ?? (guess && view.obvious ? guess.row : null);
  // A session already ticked has its answer; only an open one is worth a question.
  return { ...view, session, ask: !session && guess?.row.status === "planned" ? guess.row : null };
}

/** The planned session of a workout. A failed read hides the line — the workout itself must stay readable. */
export function usePlanSession(activity: ActivityRow | null, store?: KeyValueStore): { links: PlanLinks; plan: PlanSession | null; reload: () => void } {
  const links = useMemo(() => createPlanLinks(store ?? getStore()), [store]);
  const [state, setState] = useState<{ id: string; plan: PlanSession } | null>(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!activity) return;
    let alive = true;
    links.view(activity).then(
      (view) => {
        if (alive) setState({ id: activity.id, plan: resolve(view, activity.id) });
      },
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [links, activity, version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { links, plan: state && state.id === activity?.id ? state.plan : null, reload };
}

/** Planned repetitions of the session, with the paces saved with it, otherwise those valid on the day of the run. */
export function usePlannedReps(session: PlanDayRow | null, day: string | null, profile: ProfileRepo): PlannedReps | null {
  const [state, setState] = useState<{ id: string; reps: PlannedReps | null } | null>(null);
  useEffect(() => {
    if (!session || !day) return;
    let alive = true;
    loadAthlete(day, profile).then(
      (athlete) => {
        const reps = plannedReps({
          unitCode: catalogCodeFromId(session.catalog_unit_id),
          title: session.title,
          description: session.description,
          paces: parsePlanPaces(session.intensity),
          ownText: planDayOwnText(session) !== null,
          distanceKm: planDayKm(session),
          t10k: athlete.zones.t10k,
          level: athlete.level,
        });
        if (alive) setState({ id: session.id, reps });
      },
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [session, day, profile]);
  return state && state.id === session?.id ? state.reps : null;
}

/** "6 z 6 powtórzeń w zakresie 3:55–4:00, ostatnie najszybsze." and the other facts, one sentence each. */
export function repSentences(c: RepComparison): string[] {
  const fastest = c.fastest === null ? "" : c.fastest === c.done ? t("journal.plan.reps.lastFastest") : t("journal.plan.reps.fastest", { n: c.fastest });
  const out: string[] = [];
  if (c.pace) out.push(`${t("journal.plan.reps.inRange", { n: c.pace.inRange, done: c.done, range: `${formatPace(c.pace.fastS)}–${formatPace(c.pace.slowS)}` })}${fastest}.`);
  else out.push(`${t("journal.plan.reps.count", { done: c.done })}${fastest}.`);
  if (c.pace && (c.pace.faster > 0 || c.pace.slower > 0)) {
    out.push(
      c.pace.faster > 0 && c.pace.slower > 0
        ? t("journal.plan.reps.outside", { faster: tp("journal.plan.reps.faster", c.pace.faster), slower: c.pace.slower })
        : `${tp(c.pace.faster > 0 ? "journal.plan.reps.faster" : "journal.plan.reps.slower", c.pace.faster || c.pace.slower)}.`,
    );
  }
  if (c.done !== c.planned) out.push(t("journal.plan.reps.planned", { n: c.planned }));
  if (c.rest) {
    const show = (v: number) => (c.rest!.unit === "s" ? formatDuration(v) : `${v} m`);
    out.push(t("journal.plan.reps.rest", { done: show(c.rest.done), planned: show(c.rest.planned) }));
  }
  return out;
}

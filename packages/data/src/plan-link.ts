// Which planned session was this run? The link is `activities.plan_day_id`; the session is ticked together with it.
// The matching rules are in @wydolni/core/plan-match — here only reading, saving and undoing. Used after an import, after
// a manual entry and for the correction by hand on the workout page.

import { addDays, daysBetween } from "@wydolni/core/calendar";
import type { AdaptDay } from "@wydolni/core/plan-adapt";
import { matchPlannedSession, matchRunsToPlan } from "@wydolni/core/plan-match";
import { type ActivityRow, createActivitiesRepo } from "./activities";
import type { CollectionOptions } from "./collection";
import { catalogCodeFromId, createPlanRepo, planDayKm, type PlanDayRow, RUN_SPORTS } from "./plan";
import type { KeyValueStore } from "./store";

/** By hand a run can be linked to a session planned at most this many days away. */
export const PLAN_LINK_REACH_DAYS = 3;

export type LinkableRun = Pick<ActivityRow, "id" | "sport" | "source" | "local_date" | "distance_m" | "duration_s" | "plan_day_id">;

/** What the workout page shows: the linked session, or a guess the runner has not confirmed. */
export interface RunPlanView {
  /** the session the run is linked to */
  linked: PlanDayRow | null;
  /** the best match when nothing is linked; negative day shift = planned earlier than done */
  guess: { row: PlanDayRow; dayShift: number } | null;
  /** the guess can be shown without asking: a ticked session of the same day and no other run that fits it better */
  obvious: boolean;
  /** sessions to choose from by hand, the closest days first (the linked one is always there) */
  choices: PlanDayRow[];
}

const isSession = (row: PlanDayRow) => !(row.race_id !== null && row.catalog_unit_id === null);

const toMatchDay = (row: PlanDayRow): AdaptDay => ({
  id: row.id,
  date: row.day,
  unit: catalogCodeFromId(row.catalog_unit_id),
  distanceKm: planDayKm(row),
  durationS: row.planned_duration_s ?? 0,
  kind: isSession(row) ? "run" : "race",
  status: row.status,
});

const toMatchRun = (a: LinkableRun) => ({ id: a.id, date: a.local_date, distanceKm: (a.distance_m ?? 0) / 1000, durationS: a.duration_s ?? 0 });

/** Only runs can be a planned session. Rows from Strava are a short-lived copy: we do not write links into them. */
export const canLinkToPlan = (a: Pick<LinkableRun, "sport" | "source">) => RUN_SPORTS.has(a.sport) && a.source !== "strava";

export function createPlanLinks(store: KeyValueStore, options: CollectionOptions = {}) {
  const plan = createPlanRepo(store, options);
  const activities = createActivitiesRepo(store, options);

  const runs = async () => (await activities.list()).filter((a) => RUN_SPORTS.has(a.sport));

  function guessFor(run: LinkableRun, rows: readonly PlanDayRow[], others: readonly LinkableRun[]) {
    const taken = new Set(others.flatMap((a) => (a.plan_day_id ? [a.plan_day_id] : [])));
    const dayOf = new Map(rows.map((r) => [r.id, r.day]));
    const busyDates = new Set(others.map((a) => (a.plan_day_id ? dayOf.get(a.plan_day_id) : undefined) ?? a.local_date));
    const hit = matchPlannedSession(toMatchRun(run), rows.map(toMatchDay), { taken, busyDates });
    const row = hit ? rows.find((r) => r.id === hit.session.id) : undefined;
    return hit && row ? { row, dayShift: hit.dayShift } : null;
  }

  /** Marked by the runner: "done", or "changed" when the session was done in another form. A link never overwrites it. */
  const ticked = (row: Pick<PlanDayRow, "status">) => row.status === "done" || row.status === "changed";

  async function link(activityId: string, row: Pick<PlanDayRow, "id" | "status">): Promise<ActivityRow> {
    const saved = await activities.update(activityId, { plan_day_id: row.id });
    if (!ticked(row)) await plan.setStatus(row.id, "done");
    return saved;
  }

  /** The sessions of these runs go back to "planned", unless another run is linked to them or was done that day. */
  async function untick(links: readonly { id: string; plan_day_id: string }[]): Promise<void> {
    if (links.length === 0) return;
    const leaving = new Set(links.map((l) => l.id));
    const sessions = new Set(links.map((l) => l.plan_day_id));
    const [rows, staying] = await Promise.all([plan.all(), runs().then((all) => all.filter((a) => !leaving.has(a.id)))]);
    for (const row of rows) {
      if (!sessions.has(row.id) || row.status !== "done") continue;
      if (!staying.some((a) => a.plan_day_id === row.id || (!a.plan_day_id && a.local_date === row.day))) await plan.setStatus(row.id, "planned");
    }
  }

  return {
    link,

    async view(run: LinkableRun): Promise<RunPlanView> {
      const around = await plan.listRange(addDays(run.local_date, -PLAN_LINK_REACH_DAYS), addDays(run.local_date, PLAN_LINK_REACH_DAYS));
      const far = run.plan_day_id && !around.some((r) => r.id === run.plan_day_id) ? (await plan.all()).filter((r) => r.id === run.plan_day_id) : [];
      const rows = [...around, ...far].filter(isSession);
      const linked = rows.find((r) => r.id === run.plan_day_id) ?? null;
      const others = (await runs()).filter((a) => a.id !== run.id);
      const taken = new Set(others.flatMap((a) => (a.plan_day_id ? [a.plan_day_id] : [])));
      const guess = linked || !canLinkToPlan(run) ? null : guessFor(run, around, others);
      const sameDay = [run, ...others].filter((a) => a.local_date === run.local_date && !a.plan_day_id).map(toMatchRun);
      const closest = guess?.dayShift === 0 && ticked(guess.row) ? matchRunsToPlan(sameDay, around.map(toMatchDay), taken).get(run.id) : undefined;
      const distance = (r: PlanDayRow) => Math.abs(daysBetween(run.local_date, r.day));
      return {
        linked,
        guess,
        obvious: closest !== undefined && closest.id === guess?.row.id,
        choices: rows.filter((r) => !taken.has(r.id)).sort((a, b) => distance(a) - distance(b) || a.day.localeCompare(b.day) || a.id.localeCompare(b.id)),
      };
    },

    /**
     * After an import or a manual entry: a session of the same day is linked at once, one planned a day earlier or later
     * is only returned (`linked: false`) so the runner can be asked.
     */
    async afterSave(run: LinkableRun): Promise<{ row: PlanDayRow; dayShift: number; linked: boolean } | null> {
      if (!canLinkToPlan(run)) return null;
      const rows = await plan.listRange(addDays(run.local_date, -1), addDays(run.local_date, 1));
      if (rows.length === 0) return null;
      const guess = guessFor(run, rows, (await runs()).filter((a) => a.id !== run.id));
      if (!guess) return null;
      if (guess.dayShift !== 0) return { ...guess, linked: false };
      await link(run.id, guess.row);
      return { ...guess, linked: true };
    },

    /**
     * Same-day links for a whole batch import: how many runs were linked, and which of them ticked their session (for the
     * undo — a session the runner had ticked before stays ticked). When the connection is lost on the way, it returns
     * what was done until then.
     */
    async afterBatch(ids: readonly string[]): Promise<{ linked: number; ticked: { id: string; plan_day_id: string }[] }> {
      const added = new Set(ids);
      const [all, rows] = await Promise.all([runs(), plan.all()]);
      const fresh = all.filter((a) => added.has(a.id) && canLinkToPlan(a) && !a.plan_day_id);
      const taken = new Set(all.flatMap((a) => (a.plan_day_id ? [a.plan_day_id] : [])));
      const byId = new Map(rows.map((r) => [r.id, r]));
      const hits = matchRunsToPlan(fresh.map(toMatchRun), rows.map(toMatchDay), taken);
      const out: { id: string; plan_day_id: string }[] = [];
      let linked = 0;
      for (const [runId, session] of hits) {
        const row = byId.get(session.id)!;
        try {
          await link(runId, row);
        } catch {
          break;
        }
        linked++;
        if (!ticked(row)) out.push({ id: runId, plan_day_id: row.id });
      }
      return { linked, ticked: out };
    },

    /**
     * The runner's own choice: another session, or none. The session linked before goes back to the plan, unless it was
     * ticked by hand before the link was made (`keepTick`).
     */
    async change(run: LinkableRun, row: Pick<PlanDayRow, "id" | "status"> | null, keepTick = false): Promise<ActivityRow> {
      const before = run.plan_day_id;
      const saved = row ? await link(run.id, row) : await activities.update(run.id, { plan_day_id: null });
      if (before && before !== row?.id && !keepTick) await untick([{ id: run.id, plan_day_id: before }]);
      return saved;
    },

    /** Together with deleting runs (or undoing an import): their sessions are planned again. */
    async release(deleted: readonly Pick<ActivityRow, "id" | "plan_day_id">[]): Promise<void> {
      await untick(deleted.flatMap((a) => (a.plan_day_id ? [{ id: a.id, plan_day_id: a.plan_day_id }] : [])));
    },

    /** One of two copies of the same run was deleted: the kept one takes over its link. */
    async handOver(dropped: Pick<ActivityRow, "id" | "plan_day_id">, kept: LinkableRun): Promise<void> {
      if (!dropped.plan_day_id) return;
      if (kept.plan_day_id || !canLinkToPlan(kept)) await untick([{ id: dropped.id, plan_day_id: dropped.plan_day_id }]);
      else await activities.update(kept.id, { plan_day_id: dropped.plan_day_id });
    },

    /** After bringing a deleted run back: its session is ticked again, if the plan still has it. */
    async restore(run: Pick<ActivityRow, "plan_day_id">): Promise<void> {
      const row = run.plan_day_id ? (await plan.all()).find((d) => d.id === run.plan_day_id) : undefined;
      if (row && row.status === "planned") await plan.setStatus(row.id, "done");
    },
  };
}

export type PlanLinks = ReturnType<typeof createPlanLinks>;

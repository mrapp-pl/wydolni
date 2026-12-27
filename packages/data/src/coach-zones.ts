// Coach side of the athlete's zones and test results: read the history, add a new version (`zones_write`).
//
// Boundaries (the same as RLS and the insert trigger in 20261222120100_coach_zones_write, checked again here):
//  - insert only: a coach never updates or deletes a version, a correction is another version;
//  - `user_id` = the athlete, `created_by` = the signed-in coach (the database refuses anything else);
//  - the race/test result behind the paces (`pace_zones`, `race_result_id`) and the fields outside the form are not
//    sent: the database copies them from the athlete's version in force on the test date, so they are never blanked
//    and never set by the coach;
//  - no session, a withdrawn permission or a revoked link is `no_access`, not an exception.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Json } from "@wydolni/db";
import { athleteStore } from "./coach-athletes";
import { createProfileRepo, type ZonesInput, type ZonesRow } from "./profile";
import { coachErrorResult, type CoachResult } from "./strength-coach";
import type { WydolniClient } from "./supabase";

/** The part of a zones version a coach decides about; everything else in the form's `ZonesInput` is ignored here. */
export type CoachZonesInput = Pick<ZonesInput, "validFrom" | "source" | "hrMax" | "lthr" | "lt1Hr" | "lt2Hr" | "lt2PaceSecPerKm" | "hrZones">;

export interface AthleteZonesState {
  /** Every version, newest first. */
  history: ZonesRow[];
  /** The version in force on the given day. */
  current: ZonesRow | null;
}

/** `changed` = the version in force is no longer the one the form was filled from (the athlete saved a new one); `empty` = no result at all. */
export type AddZonesResult = CoachResult<{ id: string }> | { ok: false; reason: "changed" | "date" | "empty" };

export interface CoachZonesRepo {
  load(today: string): Promise<AthleteZonesState>;
  add(input: CoachZonesInput, basedOn: string | null, today: string): Promise<AddZonesResult>;
}

const hasResults = (input: CoachZonesInput) =>
  [input.hrMax, input.lthr, input.lt1Hr, input.lt2Hr, input.lt2PaceSecPerKm, input.hrZones].some((v) => v !== null && v !== undefined);

export function createCoachZonesRepo(client: WydolniClient, athleteId: string, coachId: string): CoachZonesRepo {
  // No cache: the coach must see the athlete's latest version before adding another one.
  const versions = createProfileRepo(athleteStore(client, athleteId, { cacheMs: 0 }));

  async function load(today: string): Promise<AthleteZonesState> {
    const history = await versions.history();
    return { history, current: history.find((row) => row.valid_from <= today) ?? null };
  }

  return {
    load,

    async add(input, basedOn, today) {
      if (!hasResults(input)) return { ok: false, reason: "empty" };
      if (input.validFrom > today) return { ok: false, reason: "date" };
      try {
        const { current } = await load(today);
        if ((current?.id ?? null) !== basedOn) return { ok: false, reason: "changed" };
        const db = client as unknown as SupabaseClient;
        const { data, error } = await db
          .from("athlete_zones")
          .insert({
            user_id: athleteId,
            created_by: coachId,
            valid_from: input.validFrom,
            // "race"/"calculated" would describe the athlete's base result, which the coach does not enter.
            source: input.source === "lab_test" ? "lab_test" : "manual",
            hr_max: input.hrMax ?? null,
            lthr: input.lthr ?? null,
            lt1_hr: input.lt1Hr ?? null,
            lt2_hr: input.lt2Hr ?? null,
            lt2_pace_s_per_km: input.lt2PaceSecPerKm ?? null,
            hr_zones: input.hrZones === null || input.hrZones === undefined ? null : (JSON.parse(JSON.stringify(input.hrZones)) as Json),
          })
          .select("id")
          .single();
        if (error) return error.message.includes("test date") ? { ok: false, reason: "date" } : coachErrorResult(error);
        return { ok: true, data: { id: (data as { id: string }).id } };
      } catch {
        return { ok: false, reason: "failed" };
      }
    },
  };
}

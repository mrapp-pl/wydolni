import { addDays } from "@wydolni/core/calendar";
import { LOCAL_USER_ID } from "@wydolni/data";
import { buildPanelSeed } from "./panel-seed";
import type { Db, Row } from "./fake-supabase";

// One athlete's account rows for the fake Supabase (coach e2e): the same invented three-week history as the seeded
// panel (plan, runs, wellness, meals, water), re-keyed from the local user to `athleteId`. Sample values only.

const COLLECTIONS = ["plan_days", "activities", "wellness_days", "meals", "water_days"] as const;

/** A 50-minute run sampled every 10 s: steady pace with a gentle hill and a slow heart-rate drift. */
function samples(durationS: number, distanceM: number) {
  const out: { t: number; dist: number; hr: number; ele: number; spd: number }[] = [];
  const speed = distanceM / durationS;
  for (let t = 0; t <= durationS; t += 10) {
    out.push({ t, dist: Math.round(speed * t * 10) / 10, hr: Math.round(138 + (t / durationS) * 14 + Math.sin(t / 120) * 2), ele: Math.round(110 + Math.sin(t / 600) * 12), spd: speed });
  }
  return out;
}

export async function buildAthleteRows(athleteId: string, today: string): Promise<Db> {
  const seed = await buildPanelSeed(today);
  const db: Db = {};
  for (const name of COLLECTIONS) {
    const raw = seed[`wydolni:v1:${name}`];
    const rows = raw ? (JSON.parse(raw) as Row[]) : [];
    db[name] = rows.map((r) => {
      const out: Row = { ...r };
      for (const key of ["user_id", "created_by", "updated_by"]) if (out[key] === LOCAL_USER_ID) out[key] = athleteId;
      return out;
    });
  }
  // The newest run comes from a watch file: give it a stream so the analysis cards have something to show.
  const runs = (db.activities ?? []).sort((a, b) => String(b.started_at).localeCompare(String(a.started_at)));
  const newest = runs[0];
  if (newest) {
    Object.assign(newest, { source: "fit", title: "Tempo nad rzeką", duration_s: 3000, distance_m: 10_200, avg_hr: 151, max_hr: 166, elevation_gain_m: 48, notes: "Ostatnie 2 km ciężko, lekki ból łydki." });
    const data = samples(3000, 10_200);
    db.activity_streams = [
      {
        id: "stream-1",
        created_at: String(newest.created_at),
        updated_at: String(newest.created_at),
        user_id: athleteId,
        activity_id: newest.id,
        format: "json",
        source_format: "fit",
        storage_bucket: "activity-files",
        storage_path: `${athleteId}/${newest.id}/stream.json`,
        samples: data,
        sample_count: data.length,
        step_s: 10,
        laps: [],
        has_gps: false,
        has_hr: true,
        has_power: false,
        route_endpoints: null,
        privacy_zone_pending: false,
        sha256: null,
        size_bytes: null,
      },
    ];
  }
  // A note from the athlete on yesterday's plan day.
  const yesterday = (db.plan_days ?? []).find((d) => d.day === addDays(today, -1)) ?? (db.plan_days ?? [])[0];
  if (yesterday) yesterday.athlete_note = "Nogi ciężkie po pracy, skróciłam o 2 km.";
  return db;
}

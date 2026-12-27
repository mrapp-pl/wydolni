import { addDays } from "@wydolni/core/calendar";
import { buildAthleteRows } from "./coach-seed";
import type { Db, Row } from "./fake-supabase";

// A year of invented account rows for the speed measurement (panel-speed.spec.ts): the three sample weeks of
// coach-seed.ts repeated back in time. Every run has a recording (one sample per 5 s, like a watch import).

const WEEKS = 52;

/** Repeatable pseudo-random numbers (same seed = same year), so two measurements read the same rows. */
function randomFrom(seed: number) {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1_664_525) + 1_013_904_223) >>> 0;
    return s / 2 ** 32;
  };
}

const DISHES = ["Owsianka z bananem", "Kurczak, ryż i warzywa", "Kanapki z twarożkiem", "Makaron z sosem pomidorowym", "Jogurt naturalny z owocami", "Zupa jarzynowa", "Łosoś pieczony z ziemniakami", "Jajecznica na maśle", "Sałatka z ciecierzycą", "Naleśniki z serem", "Kasza gryczana z gulaszem", "Koktajl mleczny", "Tofu z ryżem", "Pierogi ruskie", "Chleb z masłem orzechowym"];
const JITTERED = ["kcal", "protein_g", "carbs_g", "fat_g", "grams", "weight_kg", "sleep_minutes", "hrv_ms", "steps", "distance_m", "duration_s"];

/** A recording as the import stores it: 5 s steps with position, height, pace, heart rate and cadence. */
function recording(durationS: number, distanceM: number, random: () => number) {
  const out: Record<string, number>[] = [];
  const speed = distanceM / Math.max(durationS, 1);
  for (let t = 0; t <= durationS; t += 5) {
    out.push({
      t,
      lat: 52 + Math.sin(t / 700) * 0.013717 + random() * 0.00002,
      lon: 21 + Math.cos(t / 700) * 0.021911 + random() * 0.00002,
      ele: Math.round((110 + Math.sin(t / 600) * 12) * 100) / 100,
      dist: Math.round(speed * t),
      spd: Math.round((speed + random() * 0.4) * 100) / 100,
      hr: Math.round(138 + (t / durationS) * 14 + random() * 4),
      cad: 170 + Math.round(random() * 6),
    });
  }
  return out;
}

export async function buildYearRows(userId: string, today: string): Promise<Db> {
  const base = await buildAthleteRows(userId, today);
  const db: Db = { activities: [], activity_streams: [], plan_days: [...(base.plan_days ?? [])], wellness_days: [], meals: [], water_days: [] };
  const random = randomFrom(7);
  const hex = (n: number) => Array.from({ length: n }, () => Math.floor(random() * 16).toString(16)).join("");
  const uuid = () => `${hex(8)}-${hex(4)}-4${hex(3)}-8${hex(3)}-${hex(12)}`;
  const vary = (r: Row) => Object.fromEntries(JITTERED.filter((k) => typeof r[k] === "number").map((k) => [k, Math.round(Number(r[k]) * (0.92 + random() * 0.16) * (k === "weight_kg" ? 10 : 1)) / (k === "weight_kg" ? 10 : 1)]));
  const at = (day: string, time = "18:00:00") => `${day}T${time}.000Z`;
  const pick = (table: string, field: string, day: string) => (base[table] ?? []).filter((r) => r[field] === day);
  const put = (table: string, rows: Row[], day: string, patch: (r: Row) => Record<string, unknown>) =>
    rows.forEach((r) => {
      const saved = at(day, `18:${10 + Math.floor(random() * 50)}:${10 + Math.floor(random() * 50)}`);
      db[table]!.push({ ...r, ...vary(r), created_at: saved, updated_at: saved, ...patch(r), id: uuid() });
    });

  for (let back = 0; back < WEEKS * 7; back++) {
    const day = addDays(today, -back);
    // Template days: runs and plan from the two full past weeks, wellness from the three weeks, meals from the three days.
    const week = addDays(today, back === 0 ? 0 : -(((back - 1) % 7) + 8));
    // Yesterday and the day before both have a run, so this week's effort card has something to count (Wednesday on).
    const run = back === 2 ? addDays(today, -8) : week;
    if (back > 0) {
      put("activities", pick("activities", "local_date", run), day, () => ({ local_date: day, started_at: at(day, "06:30:00"), source: "fit", elevation_gain_m: 48, max_hr: 171 }));
    }
    if (back > 14) put("plan_days", pick("plan_days", "day", week), day, () => ({ day }));
    put("wellness_days", pick("wellness_days", "day", addDays(today, -(back % 21))), day, () => ({ day }));
    put("meals", pick("meals", "day", addDays(today, back === 0 ? 0 : -(((back - 1) % 2) + 1))), day, (r) => (back === 0 ? { day } : { day, name: DISHES[Math.floor(random() * DISHES.length)] ?? r.name }));
    put("water_days", pick("water_days", "day", addDays(today, back === 0 ? 0 : -1)), day, () => ({ day }));
  }
  const template = base.activity_streams?.[0];
  for (const a of db.activities ?? []) {
    const samples = recording(Number(a.duration_s), Number(a.distance_m), random);
    db.activity_streams!.push({ ...template, id: uuid(), created_at: String(a.created_at), updated_at: String(a.created_at), user_id: userId, activity_id: a.id, has_gps: true, samples, sample_count: samples.length, step_s: 5 } as Row);
  }
  return db;
}

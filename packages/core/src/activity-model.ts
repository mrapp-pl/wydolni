// Wspólny model aktywności (FIT, GPX, wpis ręczny) i jego podsumowanie.
// Czas próbek to sekundy od startu na zegarze ściennym (z pauzami) — dzięki temu przerwa
// w interwałach ma prawdziwą długość nawet wtedy, gdy auto-pauza zatrzymała zapis.
// „Czas ruchu” liczymy osobno: odcinek między próbkami jest ruchem, gdy prędkość ≥ MOVING_SPEED_MIN.
import { addDays, startOfWeek as weekStartOf } from "./calendar";
import { warsawDateTimeToIso, warsawOffsetMinutes } from "./warsaw-time";

export type ActivitySport = "run" | "trail_run" | "treadmill" | "walk" | "hike" | "ride" | "swim" | "strength" | "other";
export type ActivityFormat = "fit" | "gpx" | "tcx";

/** Jedna próbka strumienia. Brak pola = brak pomiaru (nie zero). */
export interface ActivitySample {
  /** sekundy od startu (zegar ścienny, z pauzami) */
  t: number;
  lat?: number;
  lon?: number;
  /** wysokość, m */
  ele?: number;
  /** dystans narastająco z urządzenia, m (GPX: brak — liczymy z GPS) */
  dist?: number;
  /** prędkość z urządzenia, m/s */
  spd?: number;
  /** tętno, ud./min */
  hr?: number;
  /** kadencja, kroki/min (obie nogi) */
  cad?: number;
  /** moc, W */
  pow?: number;
}

/** Okrążenie zapisane przez urządzenie (granice zależą od auto-pauzy i przycisku — do analizy używaj strumieni). */
export interface ActivityLap {
  /** start okrążenia, s od startu aktywności */
  startT: number;
  elapsedS: number;
  timerS: number | null;
  distanceM: number | null;
  avgHr: number | null;
  maxHr: number | null;
  avgPower: number | null;
  avgCadence: number | null;
  /** co zamknęło okrążenie: manual, distance, time, position, session_end… */
  trigger: string | null;
  /**
   * Role the watch gave the lap in a structured workout: active, interval, rest, recovery, warmup, cooldown, other.
   * Missing in rows saved before 12.2026 and in files that do not carry it.
   */
  intensity?: string;
  /** Index of the workout step the lap belongs to (a repeated step keeps its index); missing outside a workout. */
  wktStep?: number;
}

export interface ActivityTotals {
  /** czas ruchu albo czas stopera z urządzenia, s */
  durationS: number | null;
  /** czas całkowity od startu do końca, s */
  elapsedS: number | null;
  distanceM: number | null;
  /** tempo średnie s/km (z durationS i distanceM) */
  avgPaceSPerKm: number | null;
  avgHr: number | null;
  maxHr: number | null;
  avgPower: number | null;
  avgCadence: number | null;
  elevationGainM: number | null;
  elevationLossM: number | null;
}

/** Wynik parsera pliku — jeszcze przed redukcją strumienia i zapisem. */
export interface ParsedActivity {
  format: ActivityFormat;
  sport: ActivitySport;
  /** nazwa z pliku (GPX <name>, nazwa treningu z zegarka w FIT) */
  title: string | null;
  /** Effort rating the runner gave on the watch, already on the app's 1–10 scale; missing or null = not rated. */
  rpe?: number | null;
  /** start w UTC, ISO 8601 */
  startedAt: string;
  samples: ActivitySample[];
  laps: ActivityLap[];
  /** podsumowanie policzone przez urządzenie (FIT session) — ma pierwszeństwo przed liczonym */
  device: Partial<ActivityTotals>;
}

export type ActivityParseErrorCode = "EMPTY" | "NOT_GPX" | "NOT_TCX" | "NOT_FIT" | "NOT_ACTIVITY" | "NO_TIME" | "CORRUPT" | "UNSUPPORTED" | "ARCHIVE" | "TOO_BIG" | "SERVER_TOO_BIG" | "FIT_SERVER_ONLY" | "RATE_LIMITED" | "MERGE_OVERLAP" | "MERGE_DAY" | "MERGE_SPORT";

/** Błąd importu z kodem — UI tłumaczy kod na tekst (pl-journal). */
export class ActivityParseError extends Error {
  readonly code: ActivityParseErrorCode;
  constructor(code: ActivityParseErrorCode, message?: string) {
    super(message ?? code);
    this.name = "ActivityParseError";
    this.code = code;
  }
}

/** Poniżej tej prędkości odcinek nie jest ruchem (postój, dryf GPS). 0,5 m/s = 33:20 min/km. */
export const MOVING_SPEED_MIN = 0.5;
/** Dłuższa przerwa w zapisie bez informacji o dystansie = pauza. */
export const MAX_SAMPLE_GAP_S = 30;
/** Próg histerezy przewyższenia (szum wysokości poniżej progu nie sumuje się w „metry w górę”). */
export const ELEVATION_THRESHOLD_M = 2;
/** Docelowa gęstość zapisanego strumienia. */
export const STREAM_STEP_S = 5;
/**
 * Twarde limity parserów XML (GPX/TCX): zapis co 1 s przez 11 dni to ~1 mln punktów, a prawdziwy plik tej
 * wielkości i tak przekracza limit rozmiaru. Chronią pamięć i procesor przed sztucznie spreparowanym plikiem.
 */
export const MAX_ACTIVITY_POINTS = 1_000_000;
export const MAX_ACTIVITY_LAPS = 50_000;

const RUN_SPORTS: ReadonlySet<ActivitySport> = new Set(["run", "trail_run", "treadmill", "walk", "hike"]);

export function isRunLike(sport: ActivitySport): boolean {
  return RUN_SPORTS.has(sport);
}

/** Sports counted as running km everywhere (plan, trends, year): a walk, a hike or a ride is not a run. */
const RUNNING: ReadonlySet<string> = new Set(["run", "trail_run", "treadmill"]);

/**
 * Km for the header of a journal week. A week that mixes runs with other sports shows the running km only
 * (`runsOnly`), so the number agrees with the plan and the trends; any other week shows everything it has.
 */
export function weekDistance(items: readonly { sport: string; distance_m: number | null }[]): { distanceM: number; runsOnly: boolean } {
  const sum = (rows: typeof items) => rows.reduce((s, a) => s + (a.distance_m ?? 0), 0);
  const runs = sum(items.filter((a) => RUNNING.has(a.sport)));
  const all = sum(items);
  return runs > 0 && all > runs ? { distanceM: runs, runsOnly: true } : { distanceM: all, runsOnly: false };
}

const EARTH_RADIUS_M = 6371008.8;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Odległość po kuli (haversine), m. */
export function haversineM(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

const hasGps = (s: ActivitySample): s is ActivitySample & { lat: number; lon: number } =>
  s.lat !== undefined && s.lon !== undefined;

/** Próbka po przygotowaniu: dystans narastająco i czas ruchu narastająco. */
export interface PreparedSample extends ActivitySample {
  /** dystans narastająco, m (urządzenie albo GPS bez postojów) */
  d: number;
  /** czas ruchu narastająco, s */
  mt: number;
  /** odcinek (poprzednia próbka → ta) był ruchem */
  moving: boolean;
  /** długość odcinka (poprzednia próbka → ta), s */
  dt: number;
}

/**
 * Sortuje próbki, usuwa duplikaty czasu i liczy dystans oraz czas ruchu narastająco.
 * Dystans z urządzenia ma pierwszeństwo; z GPS dodajemy tylko odcinki w ruchu (dryf na postoju się nie sumuje).
 */
export function prepareSamples(samples: readonly ActivitySample[]): PreparedSample[] {
  const sorted = samples.filter((s) => Number.isFinite(s.t)).sort((a, b) => a.t - b.t);
  const out: PreparedSample[] = [];
  let prev: ActivitySample | undefined;
  for (const s of sorted) {
    if (!prev) {
      out.push({ ...s, d: 0, mt: 0, moving: false, dt: 0 });
      prev = s;
      continue;
    }
    const dt = s.t - prev.t;
    if (dt <= 0) continue;
    const last = out[out.length - 1]!;
    let dd: number | null = null;
    let fromDevice = false;
    if (s.dist !== undefined && prev.dist !== undefined) {
      dd = Math.max(0, s.dist - prev.dist);
      fromDevice = true;
    } else if (hasGps(s) && hasGps(prev)) {
      dd = haversineM(prev, s);
    }
    const moving = dd !== null ? dd / dt >= MOVING_SPEED_MIN : dt <= MAX_SAMPLE_GAP_S;
    const add = dd !== null && (fromDevice || moving) ? dd : 0;
    out.push({ ...s, d: last.d + add, mt: last.mt + (moving ? dt : 0), moving, dt });
    prev = s;
  }
  return out;
}

/** Przewyższenie z histerezą: zmiana liczy się dopiero po przekroczeniu progu od ostatniego punktu odniesienia. */
export function elevationChange(
  samples: readonly ActivitySample[],
  thresholdM = ELEVATION_THRESHOLD_M,
): { gainM: number; lossM: number } | null {
  let ref: number | undefined;
  let gain = 0;
  let loss = 0;
  for (const s of samples) {
    if (s.ele === undefined || !Number.isFinite(s.ele)) continue;
    if (ref === undefined) {
      ref = s.ele;
      continue;
    }
    const diff = s.ele - ref;
    if (diff >= thresholdM) {
      gain += diff;
      ref = s.ele;
    } else if (diff <= -thresholdM) {
      loss -= diff;
      ref = s.ele;
    }
  }
  return ref === undefined ? null : { gainM: gain, lossM: loss };
}

/** Średnia ważona czasem odcinków w ruchu dla pola próbki (tętno, moc, kadencja). */
function movingAverage(prepared: readonly PreparedSample[], field: "hr" | "pow" | "cad"): number | null {
  let sum = 0;
  let weight = 0;
  for (let i = 1; i < prepared.length; i++) {
    const s = prepared[i]!;
    const value = s[field];
    if (!s.moving || value === undefined) continue;
    sum += value * s.dt;
    weight += s.dt;
  }
  if (weight > 0) return sum / weight;
  // bez ruchu (np. siłownia) — zwykła średnia
  const values = prepared.map((s) => s[field]).filter((v): v is number => v !== undefined);
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
}

const round = (value: number | null | undefined, digits = 0): number | null => {
  if (value === null || value === undefined || !Number.isFinite(value)) return null;
  const f = 10 ** digits;
  return Math.round(value * f) / f;
};

/** A value from the device only when it can be real; the database refuses the rest, and with it the whole workout. */
const plausible = (value: number | null | undefined, min: number, max: number): number | null =>
  value !== null && value !== undefined && Number.isFinite(value) && value >= min && value <= max ? value : null;
const HR_RANGE = [20, 250] as const;
const COUNT_RANGE = [0, 30_000] as const;

/**
 * Podsumowanie aktywności: wartości z urządzenia (FIT session) mają pierwszeństwo, brakujące liczymy ze strumienia.
 * Zaokrąglenia zgodne z kolumnami bazy (dystans 0,1 m, tętno/moc/kadencja całkowite, czas w s).
 */
export function summarizeActivity(activity: Pick<ParsedActivity, "samples" | "device">): ActivityTotals {
  const prepared = prepareSamples(activity.samples);
  const first = prepared[0];
  const last = prepared[prepared.length - 1];
  const device = activity.device;
  const hrs = prepared.map((s) => s.hr).filter((v): v is number => plausible(v, ...HR_RANGE) !== null);
  const elevation = elevationChange(prepared);

  const durationS = plausible(device.durationS, 0, Infinity) ?? (last ? last.mt : null);
  const distanceM = plausible(device.distanceM, 0, Infinity) ?? (last && last.d > 0 ? last.d : null);
  const elapsedS = plausible(device.elapsedS, 0, Infinity) ?? (first && last ? last.t - first.t : null);
  const avgPace = durationS && distanceM ? durationS / (distanceM / 1000) : null;

  return {
    durationS: round(durationS),
    elapsedS: round(elapsedS),
    distanceM: round(distanceM, 1),
    avgPaceSPerKm: round(avgPace, 1),
    // A watch without the strap writes 0 bpm: no measurement, not a heart that stopped.
    avgHr: round(plausible(device.avgHr, ...HR_RANGE) ?? plausible(movingAverage(prepared, "hr"), ...HR_RANGE)),
    maxHr: round(plausible(device.maxHr, ...HR_RANGE) ?? hrs.reduce<number | null>((max, v) => (max === null || v > max ? v : max), null)),
    avgPower: round(plausible(device.avgPower, ...COUNT_RANGE) ?? plausible(movingAverage(prepared, "pow"), ...COUNT_RANGE)),
    avgCadence: round(plausible(device.avgCadence, ...COUNT_RANGE) ?? plausible(movingAverage(prepared, "cad"), ...COUNT_RANGE)),
    elevationGainM: round(plausible(device.elevationGainM, 0, 900_000) ?? elevation?.gainM, 1),
    elevationLossM: round(plausible(device.elevationLossM, 0, 900_000) ?? elevation?.lossM, 1),
  };
}

/**
 * Redukcja strumienia do ~1 próbki na `stepS` sekund: średnia w kubełku (tętno, moc, kadencja, prędkość, wysokość),
 * ostatnia pozycja i dystans. Pierwsza i ostatnia próbka zostają bez zmian (start, meta, pełny czas).
 */
export function downsampleSamples(samples: readonly ActivitySample[], stepS = STREAM_STEP_S): ActivitySample[] {
  const sorted = [...samples].sort((a, b) => a.t - b.t);
  if (sorted.length <= 2 || stepS <= 0) return sorted.map((s) => ({ ...s }));
  const first = sorted[0]!;
  const lastSample = sorted[sorted.length - 1]!;
  const out: ActivitySample[] = [{ ...first }];
  const fields = ["ele", "spd", "hr", "cad", "pow"] as const;
  let bucket: ActivitySample[] = [];
  let bucketKey = -1;

  const flush = () => {
    if (!bucket.length) return;
    const tail = bucket[bucket.length - 1]!;
    const merged: ActivitySample = { t: tail.t };
    if (tail.lat !== undefined && tail.lon !== undefined) {
      merged.lat = tail.lat;
      merged.lon = tail.lon;
    }
    if (tail.dist !== undefined) merged.dist = tail.dist;
    for (const f of fields) {
      const values = bucket.map((s) => s[f]).filter((v): v is number => v !== undefined);
      if (values.length) merged[f] = round(values.reduce((a, b) => a + b, 0) / values.length, f === "ele" || f === "spd" ? 2 : 0)!;
    }
    out.push(merged);
    bucket = [];
  };

  for (let i = 1; i < sorted.length - 1; i++) {
    const s = sorted[i]!;
    const key = Math.floor((s.t - first.t) / stepS);
    if (key !== bucketKey) {
      flush();
      bucketKey = key;
    }
    bucket.push(s);
  }
  flush();
  out.push({ ...lastSample });
  return out;
}

/** Kadencja biegowa z zegarków bywa zapisana na jedną nogę (np. 88 zamiast 176) — wtedy podwajamy. */
export function normalizeRunCadence(samples: ActivitySample[], sport: ActivitySport): ActivitySample[] {
  if (!isRunLike(sport)) return samples;
  const cads = samples.map((s) => s.cad).filter((v): v is number => v !== undefined && v > 0).sort((a, b) => a - b);
  if (!cads.length) return samples;
  const median = cads[Math.floor(cads.length / 2)]!;
  if (median >= 120) return samples;
  return samples.map((s) => (s.cad === undefined ? s : { ...s, cad: s.cad * 2 }));
}

export interface RoutePoint {
  lat: number;
  lon: number;
}

/** Start i meta trasy — oznaczone do przyszłej strefy prywatności (dom, praca). */
export interface RouteEndpoints {
  start: RoutePoint;
  end: RoutePoint;
}

export function routeEndpoints(samples: readonly ActivitySample[]): RouteEndpoints | null {
  const gps = samples.filter(hasGps);
  const start = gps[0];
  const end = gps[gps.length - 1];
  if (!start || !end) return null;
  return { start: { lat: start.lat, lon: start.lon }, end: { lat: end.lat, lon: end.lon } };
}

/** Usuwa pozycję z próbek w promieniu `radiusM` od punktów (strefa prywatności); reszta danych zostaje. */
export function hideRouteNear(
  samples: readonly ActivitySample[],
  points: readonly RoutePoint[],
  radiusM: number,
): ActivitySample[] {
  return samples.map((s) => {
    if (!hasGps(s) || !points.some((p) => haversineM(p, s) <= radiusM)) return s;
    const copy: ActivitySample = { ...s };
    delete copy.lat;
    delete copy.lon;
    return copy;
  });
}

/** Wszystko, co aplikacja zapisuje po imporcie pliku (sam plik nie jest przechowywany). */
export interface ActivityImport {
  format: ActivityFormat;
  sport: ActivitySport;
  title: string | null;
  /** effort rating from the watch (1–10), null = not rated */
  rpe: number | null;
  startedAt: string;
  localDate: string;
  totals: ActivityTotals;
  laps: ActivityLap[];
  /** strumień zredukowany do ~1 próbki / stepS */
  samples: ActivitySample[];
  stepS: number;
  endpoints: RouteEndpoints | null;
  hasGps: boolean;
  hasHr: boolean;
  hasPower: boolean;
}

/** Z wyniku parsera robi komplet do zapisu: podsumowanie z pełnych danych, strumień zredukowany. */
export function prepareImport(parsed: ParsedActivity, stepS = STREAM_STEP_S): ActivityImport {
  const totals = summarizeActivity(parsed);
  return {
    format: parsed.format,
    sport: parsed.sport,
    title: parsed.title,
    rpe: parsed.rpe ?? null,
    startedAt: parsed.startedAt,
    localDate: warsawLocalDate(parsed.startedAt),
    totals,
    laps: parsed.laps,
    samples: downsampleSamples(parsed.samples, stepS),
    stepS,
    endpoints: routeEndpoints(parsed.samples),
    hasGps: parsed.samples.some(hasGps),
    hasHr: parsed.samples.some((s) => s.hr !== undefined),
    hasPower: parsed.samples.some((s) => s.pow !== undefined),
  };
}

// ── Czas lokalny (Europe/Warsaw) ─────────────────────────────────────────────
// Reguła UE: czas letni od ostatniej niedzieli marca 01:00 UTC do ostatniej niedzieli października 01:00 UTC.
// Liczone ręcznie, żeby nie zależeć od danych stref w Intl (Hermes na starszych Androidach).

export { warsawOffsetMinutes, warsawDateTimeToIso } from "./warsaw-time";

const pad = (n: number) => String(n).padStart(2, "0");

/** Data dnia YYYY-MM-DD w Europe/Warsaw dla chwili ISO (nigdy toISOString().slice(0, 10)). */
export function warsawLocalDate(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) throw new RangeError(`Niepoprawna data: ${iso}`);
  const local = new Date(ms + warsawOffsetMinutes(ms) * 60_000);
  return `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())}`;
}

/** Godzina HH:MM w Europe/Warsaw dla chwili ISO. */
export function warsawLocalTime(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return "--:--";
  const local = new Date(ms + warsawOffsetMinutes(ms) * 60_000);
  return `${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}`;
}

/**
 * Has the typed wall-clock start (`YYYY-MM-DD`, `HH:MM`) not come yet, neither in Warsaw nor on the user's device? A runner
 * abroad types the time of their own watch, so a start that has passed on either clock is not a future one.
 */
export function startIsLater(date: string, time: string, now: Date = new Date(), deviceOffsetMin: number = -now.getTimezoneOffset()): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return false;
  const iso = now.toISOString();
  const device = new Date(now.getTime() + deviceOffsetMin * 60_000).toISOString().slice(0, 16);
  const warsaw = `${warsawLocalDate(iso)}T${warsawLocalTime(iso)}`;
  return `${date}T${time}` > (device > warsaw ? device : warsaw);
}

/** Godzina (0–23) w Europe/Warsaw dla chwili; niepoprawna data → null. */
export function warsawHour(at: Date): number | null {
  const ms = at.getTime();
  if (!Number.isFinite(ms)) return null;
  return new Date(ms + warsawOffsetMinutes(ms) * 60_000).getUTCHours();
}

/**
 * Timestamp → ISO UTC instant. With a zone (`Z`, `+01:00`, `+0100`, `+01`) it is that instant; without one it is read
 * as Warsaw local time (never as the device's zone, so every device gets the same answer). Null when unreadable.
 */
export function warsawInstantIso(raw: string): string | null {
  const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(:\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}(?::?\d{2})?)?$/.exec(raw.trim());
  if (!m) return null;
  const sec = m[3] ?? ":00";
  const zone = m[4];
  const ms = zone ? Date.parse(`${m[1]}T${m[2]}${sec}${/^.\d{2}$/.test(zone) ? `${zone}:00` : zone}`) : Date.parse(warsawDateTimeToIso(m[1] as string, m[2]) ?? "") + Number(sec.slice(1)) * 1000;
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

/** Poniedziałek tygodnia i dodawanie dni — z ./calendar (jedno źródło dat dnia). */
export { addDays, startOfWeek as weekStartOf } from "./calendar";

export interface WeekSummary<T> {
  /** poniedziałek tygodnia */
  weekStart: string;
  /** niedziela tygodnia */
  weekEnd: string;
  distanceM: number;
  durationS: number;
  count: number;
  items: T[];
}

/** Grupuje aktywności po tygodniach (pon–nd), od najnowszego; w tygodniu od najnowszej aktywności. */
export function groupByWeek<T extends { local_date: string; started_at: string; distance_m: number | null; duration_s: number | null }>(
  activities: readonly T[],
): WeekSummary<T>[] {
  const weeks = new Map<string, WeekSummary<T>>();
  for (const a of activities) {
    const start = weekStartOf(a.local_date);
    let week = weeks.get(start);
    if (!week) {
      week = { weekStart: start, weekEnd: addDays(start, 6), distanceM: 0, durationS: 0, count: 0, items: [] };
      weeks.set(start, week);
    }
    week.distanceM += a.distance_m ?? 0;
    week.durationS += a.duration_s ?? 0;
    week.count += 1;
    week.items.push(a);
  }
  const byStartDesc = (x: T, y: T) => (x.started_at < y.started_at ? 1 : x.started_at > y.started_at ? -1 : 0);
  return [...weeks.values()]
    .sort((a, b) => (a.weekStart < b.weekStart ? 1 : -1))
    .map((w) => ({ ...w, items: w.items.sort(byStartDesc) }));
}

/** Pierwsze `visible` tygodni (od najnowszego) i informacja, czy są starsze — do przycisku „Pokaż wcześniejsze”. */
export function sliceWeeks<T>(weeks: readonly T[], visible: number): { shown: T[]; hasMore: boolean } {
  const n = Math.max(0, Math.floor(visible));
  return { shown: weeks.slice(0, n), hasMore: weeks.length > n };
}

/**
 * Czas z GPX/TCX → ms UTC. Według specyfikacji czas bez strefy to UTC (Date.parse czytałby go
 * w strefie urządzenia); normalizuje też spację zamiast "T" i przesunięcie "+0200" / "+02" bez dwukropka
 * (Safari ich nie czyta). Zwraca NaN dla nieczytelnego tekstu.
 */
export function parseXmlTime(text: string): number {
  let t = text.trim().replace(/^(\d{4}-\d{2}-\d{2})\s+(?=\d)/, "$1T");
  if (!/^\d{4}-\d{2}-\d{2}T/.test(t)) return Date.parse(t);
  const m = /([+-])(\d{2})(?::?(\d{2}))?$/.exec(t.slice(11));
  if (m) t = `${t.slice(0, 11 + m.index)}${m[1]}${m[2]}:${m[3] ?? "00"}`;
  else if (!/[zZ]$/.test(t)) t += "Z";
  return Date.parse(t);
}

/** Czas z pliku wiarygodny tylko w latach 2000–2100 (zegarki bez fixa GPS zapisują 1970 albo 0001). */
export function isPlausibleActivityTime(ms: number): boolean {
  return Number.isFinite(ms) && ms >= Date.UTC(2000, 0, 1) && ms < Date.UTC(2100, 0, 1);
}

/** Usuwa wartości-wartowniki (tętno 65535, wysokość −32768): pole znika, próbka zostaje. */
export function sanitizeSampleValues(sample: Omit<ActivitySample, "t">): void {
  if (sample.hr !== undefined && (sample.hr < 20 || sample.hr > 250)) delete sample.hr;
  if (sample.ele !== undefined && (sample.ele < -500 || sample.ele > 9000)) delete sample.ele;
  if (sample.cad !== undefined && sample.cad > 300) delete sample.cad;
  if (sample.pow !== undefined && sample.pow > 3000) delete sample.pow;
  if (sample.spd !== undefined && sample.spd > 50) delete sample.spd;
}

/** Clock time stored for a manual entry saved without a time (the default of `warsawDateTimeToIso`). */
const NO_TIME_PLACEHOLDER = "12:00";

/**
 * Whether the start time of an activity is real. The manual form stores 12:00 when no time was typed, so a manual entry
 * at exactly 12:00 counts as unknown: "you ate 40 minutes before the start" must never rest on a placeholder.
 */
export function hasKnownStartTime(activity: { source: string; started_at: string }): boolean {
  const time = warsawLocalTime(activity.started_at);
  return time !== "--:--" && !(activity.source === "manual" && time === NO_TIME_PLACEHOLDER);
}

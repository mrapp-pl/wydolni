// Łączenie dwóch plików jednego treningu (awaria zegarka, pauza i ponowny start). Czysta funkcja, bez I/O:
// przerwa między plikami to pauza (nie wchodzi w czas ruchu ani dystans), a nakładanie się plików to błąd.
import {
  ActivityParseError,
  summarizeActivity,
  warsawLocalDate,
  type ActivityLap,
  type ActivitySample,
  type ActivityTotals,
  type ParsedActivity,
} from "./activity-model";

/** Największe tolerowane nakładanie się końca pierwszego pliku i początku drugiego, s. */
export const MAX_MERGE_OVERLAP_S = 30;

const SUM_FIELDS = ["durationS", "distanceM", "elevationGainM", "elevationLossM"] as const;

function mergeDevice(a: Partial<ActivityTotals>, b: Partial<ActivityTotals>): Partial<ActivityTotals> {
  const out: Partial<ActivityTotals> = {};
  for (const f of SUM_FIELDS) {
    const x = a[f];
    const y = b[f];
    if (x != null && y != null) out[f] = x + y;
  }
  if (a.maxHr != null && b.maxHr != null) out.maxHr = Math.max(a.maxHr, b.maxHr);
  // Średnie i czas całkowity (z przerwą) liczymy ze strumienia — sumowanie średnich dałoby złą wartość.
  return out;
}

/**
 * Łączy dwie aktywności w jedną. Kolejność argumentów nie ma znaczenia (sortujemy po starcie).
 * Błędy: `EMPTY` (brak próbek), `MERGE_SPORT`, `MERGE_DAY` (inny dzień w Europe/Warsaw), `MERGE_OVERLAP`
 * (nakładanie dłuższe niż {@link MAX_MERGE_OVERLAP_S}).
 */
export function mergeActivities(x: ParsedActivity, y: ParsedActivity): ParsedActivity {
  if (!x.samples.length || !y.samples.length) throw new ActivityParseError("EMPTY");
  const xs = Date.parse(x.startedAt);
  const ys = Date.parse(y.startedAt);
  if (!Number.isFinite(xs) || !Number.isFinite(ys)) throw new ActivityParseError("NO_TIME");
  const [a, b, aStart, bStart] = xs <= ys ? [x, y, xs, ys] : [y, x, ys, xs];
  if (a.sport !== b.sport) throw new ActivityParseError("MERGE_SPORT");
  if (warsawLocalDate(a.startedAt) !== warsawLocalDate(b.startedAt)) throw new ActivityParseError("MERGE_DAY");

  const aSamples = [...a.samples].sort((p, q) => p.t - q.t);
  const aEndT = aSamples[aSamples.length - 1]!.t;
  const offsetS = (bStart - aStart) / 1000;
  if (aEndT - offsetS > MAX_MERGE_OVERLAP_S) throw new ActivityParseError("MERGE_OVERLAP");

  // Dystans z urządzenia w drugim pliku zaczyna się od zera — dokładamy dystans końcowy pierwszego.
  const lastDist = [...aSamples].reverse().find((s) => s.dist !== undefined)?.dist;
  const distShift = lastDist ?? 0;
  const shifted: ActivitySample[] = b.samples
    .map((s) => {
      const t = s.t + offsetS;
      return { ...s, t, ...(s.dist !== undefined && lastDist !== undefined ? { dist: s.dist + distShift } : {}) };
    })
    .filter((s) => s.t > aEndT)
    .sort((p, q) => p.t - q.t);

  const laps: ActivityLap[] = [...a.laps, ...b.laps.map((l) => ({ ...l, startT: l.startT + offsetS }))];
  return {
    format: a.format === b.format ? a.format : "gpx",
    sport: a.sport,
    title: a.title ?? b.title,
    // The rating given after the last part is about the whole workout.
    rpe: b.rpe ?? a.rpe ?? null,
    startedAt: a.startedAt,
    samples: [...aSamples, ...shifted],
    laps,
    device: mergeDevice(a.device, b.device),
  };
}

/** Largest gap (s) between the end of one file and the start of the next for them to be offered as one workout. */
export const MAX_MERGE_OFFER_GAP_S = 2 * 3600;

export type FileMergePlan =
  | { kind: "offer"; merged: ParsedActivity; distanceM: number | null; durationS: number | null }
  | { kind: "separate" }
  | { kind: "error"; code: "MERGE_OVERLAP" };

/**
 * Decision for the "these two files are one workout" step (two parsed files, phone import). Offers a merge only
 * when both files have samples and a start time, the same sport, the same Europe/Warsaw day and the later one
 * starts within {@link MAX_MERGE_OFFER_GAP_S} of the earlier one's end. Files that overlap by more than
 * {@link MAX_MERGE_OVERLAP_S} give an error (nothing saved). Never merges by itself — the caller asks the user.
 */
export function planFileMerge(x: ParsedActivity, y: ParsedActivity): FileMergePlan {
  if (!x.samples.length || !y.samples.length) return { kind: "separate" };
  const xs = Date.parse(x.startedAt);
  const ys = Date.parse(y.startedAt);
  if (!Number.isFinite(xs) || !Number.isFinite(ys)) return { kind: "separate" };
  const [a, b, aStart, bStart] = xs <= ys ? [x, y, xs, ys] : [y, x, ys, xs];
  if (a.sport !== b.sport || warsawLocalDate(a.startedAt) !== warsawLocalDate(b.startedAt)) return { kind: "separate" };
  const aEndT = Math.max(...a.samples.map((s) => s.t));
  const gapS = (bStart - aStart) / 1000 - aEndT;
  if (gapS > MAX_MERGE_OFFER_GAP_S) return { kind: "separate" };
  try {
    const merged = mergeActivities(a, b);
    const totals = summarizeActivity(merged);
    return { kind: "offer", merged, distanceM: totals.distanceM, durationS: totals.durationS };
  } catch (error) {
    if (error instanceof ActivityParseError && error.code === "MERGE_OVERLAP") return { kind: "error", code: "MERGE_OVERLAP" };
    return { kind: "separate" };
  }
}

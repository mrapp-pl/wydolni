// Karta „Mój rekord” do udostępnienia: jedyne pola, które wolno narysować na obrazku. Lista jest zamknięta —
// bez mapy, tętna, wagi i kalorii. Aktywności ze Stravy nigdy nie dają karty (zasady danych).
import { isDistanceRecord, type RecordActivity, type RecordDistanceId } from "./records";
import { formatDuration, formatPace, paceFrom } from "./time";

/** Wszystko, co może trafić na obraz. Test pilnuje, żeby ta lista się nie rozrosła. */
export const RECORD_SHARE_FIELDS = ["distanceId", "time", "pace", "date"] as const;

export interface RecordShareCard {
  distanceId: RecordDistanceId;
  /** czas całej aktywności, „h:mm:ss” albo „m:ss” */
  time: string;
  /** tempo „m:ss” na km */
  pace: string;
  /** YYYY-MM-DD (lokalna data aktywności) */
  date: string;
}

/** Karta rekordu; null, gdy aktywność nie jest rekordem albo pochodzi ze Stravy. Czas i tempo przez helpery z time.ts. */
export function recordShareCard(activity: RecordActivity, all: readonly RecordActivity[]): RecordShareCard | null {
  if (activity.source === "strava") return null;
  if (!activity.distance_m || !activity.duration_s) return null;
  const distanceId = isDistanceRecord(activity, all);
  if (!distanceId) return null;
  const pace = paceFrom(activity.duration_s, activity.distance_m / 1000);
  if (pace === null) return null;
  return { distanceId, time: formatDuration(activity.duration_s), pace: formatPace(pace), date: activity.local_date };
}

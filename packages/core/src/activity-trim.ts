// Przycinanie aktywności po dystansie (zapomniany stop, start zegarka przed wyjściem) i zapis wyniku jako GPX.
// Czyste funkcje, bez I/O: oryginał nigdy nie jest zmieniany, a podsumowanie liczy się od nowa ze strumienia.
import { prepareSamples, type ActivitySample, type ParsedActivity } from "./activity-model";

export type TrimErrorCode = "RANGE" | "TOO_FEW_SAMPLES";

export type TrimResult = { ok: true; activity: ParsedActivity } | { ok: false; error: TrimErrorCode };

/**
 * Zostawia próbki z dystansem w [startM, endM] (dystans narastający jak w `prepareSamples`: urządzenie albo GPS).
 * Czas próbek liczymy od nowa od pierwszej zachowanej, `startedAt` przesuwa się o ten sam odcinek.
 * Podsumowanie urządzenia (`device`) odpada — po przycięciu nie opisuje już treningu — a okrążenia
 * zostają tylko te, które zaczynają się w zachowanym fragmencie.
 * Błędy: `RANGE` (start >= end, wartości spoza liczb, ujemny start) i `TOO_FEW_SAMPLES` (< 2 próbki po przycięciu).
 */
export function trimActivity(activity: ParsedActivity, startM: number, endM: number): TrimResult {
  if (!Number.isFinite(startM) || !Number.isFinite(endM) || startM < 0 || startM >= endM) {
    return { ok: false, error: "RANGE" };
  }
  const prepared = prepareSamples(activity.samples);
  const kept = prepared.filter((s) => s.d >= startM && s.d <= endM);
  if (kept.length < 2) return { ok: false, error: "TOO_FEW_SAMPLES" };

  const t0 = kept[0]!.t;
  const dist0 = kept.find((s) => s.dist !== undefined)?.dist;
  const startMs = Date.parse(activity.startedAt);
  if (!Number.isFinite(startMs)) return { ok: false, error: "RANGE" };
  const endT = kept[kept.length - 1]!.t;

  const samples: ActivitySample[] = kept.map((p) => {
    // pola pomocnicze `prepareSamples` (d, mt, moving, dt) nie należą do modelu
    const { d: _d, mt: _mt, moving: _moving, dt: _dt, ...s } = p;
    return { ...s, t: s.t - t0, ...(s.dist !== undefined && dist0 !== undefined ? { dist: s.dist - dist0 } : {}) };
  });
  const laps = activity.laps
    .filter((l) => l.startT >= t0 && l.startT < endT)
    .map((l) => ({ ...l, startT: l.startT - t0 }));

  return {
    ok: true,
    activity: {
      ...activity,
      startedAt: new Date(startMs + t0 * 1000).toISOString(),
      samples,
      laps,
      device: {},
    },
  };
}

const xmlEscape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Zapis aktywności jako GPX 1.1 (Garmin TrackPointExtension: tętno, kadencja). Próbki bez pozycji
 * dostają współrzędne 0,0, które parser pomija — tak samo jak plik z zegarka bez GPS. Tytuł jest znakowo escapowany.
 */
export function activityToGpx(activity: ParsedActivity): string {
  const startMs = Date.parse(activity.startedAt);
  const points = activity.samples
    .map((s) => {
      const ext: string[] = [];
      if (s.hr !== undefined) ext.push(`<gpxtpx:hr>${Math.round(s.hr)}</gpxtpx:hr>`);
      if (s.cad !== undefined) ext.push(`<gpxtpx:cad>${Math.round(s.cad)}</gpxtpx:cad>`);
      const extensions = ext.length
        ? `<extensions><gpxtpx:TrackPointExtension>${ext.join("")}</gpxtpx:TrackPointExtension></extensions>`
        : "";
      const ele = s.ele !== undefined ? `<ele>${s.ele}</ele>` : "";
      const time = new Date(startMs + s.t * 1000).toISOString();
      return `<trkpt lat="${s.lat ?? 0}" lon="${s.lon ?? 0}">${ele}<time>${time}</time>${extensions}</trkpt>`;
    })
    .join("\n");
  const type = activity.sport === "trail_run" ? "trail_running" : activity.sport === "walk" ? "walking" : activity.sport === "hike" ? "hiking" : activity.sport === "ride" ? "cycling" : "running";
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx creator="Wydolni" version="1.1" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1">
<metadata><time>${activity.startedAt}</time></metadata>
<trk>${activity.title ? `<name>${xmlEscape(activity.title)}</name>` : ""}<type>${type}</type>
<trkseg>
${points}
</trkseg>
</trk>
</gpx>`;
}

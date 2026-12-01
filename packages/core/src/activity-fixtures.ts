// Syntetyczne aktywności do testów i podglądu UI (nigdy prawdziwe dane użytkownika).
// Trasa biegnie na wschód wzdłuż równoleżnika od punktu startu; prędkość, tętno i wysokość opisują odcinki.

import type { ActivitySample } from "./activity-model";
import { round2 } from "./round";

export interface SyntheticSegment {
  durationS: number;
  /** m/s; 0 = postój */
  speed: number;
  /** tętno na początku i końcu odcinka (liniowo) */
  hr?: [number, number];
  /** zmiana wysokości w odcinku, m */
  climbM?: number;
  /** zegarek nie zapisuje (auto-pauza) — w tym czasie brak próbek */
  paused?: boolean;
  cad?: number;
  pow?: number;
}

export interface SyntheticOptions {
  stepS?: number;
  lat?: number;
  lon?: number;
  ele?: number;
  /** dodaj pole dist (jak FIT) */
  withDistance?: boolean;
  /** bez pozycji GPS (np. bieżnia) */
  noGps?: boolean;
}

const EARTH_RADIUS_M = 6371008.8;

/** Generuje próbki co `stepS` s dla kolejnych odcinków. */
export function syntheticSamples(segments: readonly SyntheticSegment[], options: SyntheticOptions = {}): ActivitySample[] {
  const stepS = options.stepS ?? 1;
  const lat0 = options.lat ?? 52.2;
  const lon0 = options.lon ?? 21.0;
  const metersPerDegLon = (Math.PI / 180) * EARTH_RADIUS_M * Math.cos((lat0 * Math.PI) / 180);
  let t = 0;
  let d = 0;
  let ele = options.ele ?? 100;
  const out: ActivitySample[] = [];
  const push = (hr: number | undefined, seg: SyntheticSegment | undefined) => {
    const s: ActivitySample = { t, ele: round2(ele) };
    if (!options.noGps) {
      s.lat = lat0;
      s.lon = lon0 + d / metersPerDegLon;
    }
    if (options.withDistance) s.dist = d;
    if (hr !== undefined) s.hr = Math.round(hr);
    if (seg?.cad !== undefined) s.cad = seg.cad;
    if (seg?.pow !== undefined) s.pow = seg.pow;
    out.push(s);
  };
  push(segments[0]?.hr?.[0], segments[0]);
  for (const seg of segments) {
    const steps = Math.round(seg.durationS / stepS);
    for (let k = 1; k <= steps; k++) {
      t += stepS;
      d += seg.speed * stepS;
      ele += (seg.climbM ?? 0) / steps;
      if (seg.paused) continue;
      const hr = seg.hr ? seg.hr[0] + ((seg.hr[1] - seg.hr[0]) * k) / steps : undefined;
      push(hr, seg);
    }
  }
  return out;
}

/** Zapisuje próbki jako GPX (Garmin TrackPointExtension) — do testów parsera. */
export function syntheticGpx(
  samples: readonly ActivitySample[],
  options: { startedAt: string; name?: string; type?: string; halfCadence?: boolean },
): string {
  const startMs = Date.parse(options.startedAt);
  const points = samples
    .map((s) => {
      const ext: string[] = [];
      if (s.hr !== undefined) ext.push(`<gpxtpx:hr>${s.hr}</gpxtpx:hr>`);
      if (s.cad !== undefined) ext.push(`<gpxtpx:cad>${options.halfCadence ? s.cad / 2 : s.cad}</gpxtpx:cad>`);
      const extensions = ext.length
        ? `<extensions><gpxtpx:TrackPointExtension>${ext.join("")}</gpxtpx:TrackPointExtension></extensions>`
        : "";
      const ele = s.ele !== undefined ? `<ele>${s.ele}</ele>` : "";
      const time = new Date(startMs + s.t * 1000).toISOString();
      return `<trkpt lat="${s.lat ?? 0}" lon="${s.lon ?? 0}">${ele}<time>${time}</time>${extensions}</trkpt>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx creator="test" version="1.1" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1">
<metadata><time>${options.startedAt}</time></metadata>
<trk>${options.name ? `<name>${options.name}</name>` : ""}${options.type ? `<type>${options.type}</type>` : ""}
<trkseg>
${points}
</trkseg>
</trk>
</gpx>`;
}

/**
 * Trasa bez czasu (jak z planera tras): punkty co `stepM` na wschód od Warszawy, wysokość z funkcji km → m.
 * Do testów profilu trasy i przejść w przeglądarce (np. półmaraton z pagórkami).
 */
export function syntheticCourseGpx(
  distanceKm: number,
  elevation: (km: number) => number,
  options: { name?: string; stepM?: number; route?: boolean } = {},
): string {
  const stepM = options.stepM ?? 25;
  const lat = 52.2;
  // 1° długości na tej szerokości ≈ 68,3 km — punkty po równoleżniku
  const mPerDegLon = (Math.PI / 180) * 6371008.8 * Math.cos((lat * Math.PI) / 180);
  const tag = options.route ? "rtept" : "trkpt";
  const pts: string[] = [];
  for (let m = 0; m <= distanceKm * 1000 + 1e-6; m += stepM) {
    const lon = 21 + m / mPerDegLon;
    pts.push(`<${tag} lat="${lat}" lon="${lon.toFixed(7)}"><ele>${elevation(m / 1000).toFixed(1)}</ele></${tag}>`);
  }
  const body = options.route
    ? `<rte>${options.name ? `<name>${options.name}</name>` : ""}\n${pts.join("\n")}\n</rte>`
    : `<trk>${options.name ? `<name>${options.name}</name>` : ""}\n<trkseg>\n${pts.join("\n")}\n</trkseg>\n</trk>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx creator="test" version="1.1" xmlns="http://www.topografix.com/GPX/1/1">
${body}
</gpx>`;
}

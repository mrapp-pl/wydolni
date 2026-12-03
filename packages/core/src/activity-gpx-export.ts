// Eksport zapisanej aktywności do GPX 1.1 (trasa + czas + wysokość + tętno/kadencja w rozszerzeniu Garmin).
// Odwrotność parseGpx: wynik da się wczytać z powrotem. Czysta funkcja — plik składa przeglądarka.

import { isRunLike, type ActivitySample, type ActivitySport } from "./activity-model";

export interface GpxExportInput {
  title: string | null;
  sport: ActivitySport;
  /** start w UTC, ISO 8601 */
  startedAt: string;
  samples: readonly ActivitySample[];
}

const esc = (text: string) => text.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]!);

/** Typ w polu <type> rozpoznawany przez parseGpx i większość aplikacji. */
const GPX_TYPE: Record<ActivitySport, string> = {
  run: "running",
  trail_run: "trail running",
  treadmill: "treadmill running",
  walk: "walking",
  hike: "hiking",
  ride: "cycling",
  swim: "swimming",
  strength: "strength training",
  other: "other",
};

/** Czy aktywność ma co eksportować: co najmniej 2 próbki z pozycją. */
export function canExportGpx(samples: readonly ActivitySample[] | null | undefined): boolean {
  return (samples ?? []).filter((s) => s.lat !== undefined && s.lon !== undefined).length >= 2;
}

/** GPX z próbek z pozycją GPS. Rzuca RangeError, gdy brak trasy albo startedAt nie jest datą. */
export function activityToGpx(input: GpxExportInput): string {
  const startMs = Date.parse(input.startedAt);
  if (!Number.isFinite(startMs)) throw new RangeError("startedAt");
  const withGps = input.samples.filter((s) => s.lat !== undefined && s.lon !== undefined && Number.isFinite(s.t));
  if (withGps.length < 2) throw new RangeError("samples");
  // parseGpx podwaja kadencję biegową < 120 (kroki jednej nogi); eksportujemy w tej samej konwencji.
  const halve = isRunLike(input.sport);
  const points = withGps
    .map((s) => {
      const ext: string[] = [];
      if (s.hr !== undefined) ext.push(`<gpxtpx:hr>${Math.round(s.hr)}</gpxtpx:hr>`);
      if (s.cad !== undefined) ext.push(`<gpxtpx:cad>${Math.round(halve ? s.cad / 2 : s.cad)}</gpxtpx:cad>`);
      const extensions = ext.length ? `<extensions><gpxtpx:TrackPointExtension>${ext.join("")}</gpxtpx:TrackPointExtension></extensions>` : "";
      const ele = s.ele !== undefined && Number.isFinite(s.ele) ? `<ele>${s.ele.toFixed(1)}</ele>` : "";
      const time = new Date(startMs + s.t * 1000).toISOString();
      return `<trkpt lat="${s.lat!.toFixed(6)}" lon="${s.lon!.toFixed(6)}">${ele}<time>${time}</time>${extensions}</trkpt>`;
    })
    .join("\n");
  const name = input.title ? `<name>${esc(input.title)}</name>` : "";
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx creator="Wydolni" version="1.1" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1">
<metadata><time>${new Date(startMs).toISOString()}</time></metadata>
<trk>${name}<type>${GPX_TYPE[input.sport]}</type>
<trkseg>
${points}
</trkseg>
</trk>
</gpx>
`;
}

/** Nazwa pliku GPX: `RRRR-MM-DD-tytul.gpx`, bez polskich znaków i znaków specjalnych (max 40 znaków tytułu). */
export function gpxFileName(localDate: string, title: string | null | undefined, fallback = "trening"): string {
  const slug = (title ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ł/g, "l")
    .replace(/Ł/g, "L")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "")
    .toLowerCase();
  return `${localDate}-${slug || fallback}.gpx`;
}

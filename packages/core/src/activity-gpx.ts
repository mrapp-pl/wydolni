// Parser GPX bez DOMParser (działa w przeglądarce, Node i React Native/Hermes).
// Czyta ślady <trk>/<trkseg>/<trkpt> z czasem, wysokością i rozszerzeniami Garmin/Strava
// (tętno, kadencja, moc). Plik bez czasu w punktach to trasa, nie trening — odrzucamy go.

import {
  ActivityParseError,
  isPlausibleActivityTime,
  parseXmlTime,
  normalizeRunCadence,
  sanitizeSampleValues,
  type ActivitySample,
  type ActivitySport,
  type ParsedActivity,
} from "./activity-model";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

export function decodeXml(text: string): string {
  const cdata = /^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/.exec(text);
  if (cdata) return cdata[1]!.trim();
  return text
    .replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (match, code: string) => {
      if (code[0] === "#") {
        const n = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        // poza zakresem Unicode (np. &#99999999;) fromCodePoint rzuciłby RangeError — zostawiamy tekst bez zmian
        return Number.isInteger(n) && n >= 0 && n <= 0x10ffff ? String.fromCodePoint(n) : match;
      }
      return ENTITIES[code.toLowerCase()] ?? match;
    })
    .trim();
}

/** Treść pierwszego elementu o nazwie (z dowolnym prefiksem przestrzeni nazw). */
export function tagText(xml: string, names: string): string | undefined {
  const re = new RegExp(`<(?:[\\w-]+:)?(?:${names})\\b[^>]*>([\\s\\S]*?)</(?:[\\w-]+:)?(?:${names})>`, "i");
  const m = re.exec(xml);
  return m ? decodeXml(m[1]!) : undefined;
}

export function tagNumber(xml: string, names: string): number | undefined {
  const text = tagText(xml, names);
  if (text === undefined || text === "") return undefined;
  const n = Number(text.replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
}

export function attrNumber(attrs: string, name: string): number | undefined {
  const m = new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, "i").exec(attrs);
  if (!m) return undefined;
  const n = Number(m[1]!.replace(",", "."));
  return Number.isFinite(n) ? n : undefined;
}

/** Typ aktywności z <type> (Garmin: "running", Strava: "running" albo kod liczbowy). */
export function gpxSport(type: string | undefined): ActivitySport {
  const v = (type ?? "").trim().toLowerCase();
  if (!v) return "run";
  if (v === "9") return "run";
  if (v === "1") return "ride";
  if (v === "10") return "walk";
  if (v === "11") return "hike";
  if (/treadmill|bieżnia/.test(v)) return "treadmill";
  if (/trail/.test(v)) return "trail_run";
  if (/run|bieg/.test(v)) return "run";
  if (/walk|spacer|marsz/.test(v)) return "walk";
  if (/hik|wędr/.test(v)) return "hike";
  if (/cycl|bik|ride|rower/.test(v)) return "ride";
  if (/swim|pływ/.test(v)) return "swim";
  if (/strength|sił/.test(v)) return "strength";
  return "other";
}

const POINT_RE = /<(?:[\w-]+:)?trkpt\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:[\w-]+:)?trkpt>)/gi;

/** Parsuje tekst pliku GPX do wspólnego modelu aktywności. */
export function parseGpx(xml: string): ParsedActivity {
  if (!xml || !xml.trim()) throw new ActivityParseError("EMPTY");
  if (!/<(?:[\w-]+:)?gpx\b/i.test(xml)) throw new ActivityParseError("NOT_GPX");

  const trkStart = xml.search(/<(?:[\w-]+:)?trk\b/i);
  if (trkStart < 0) throw new ActivityParseError(/<(?:[\w-]+:)?rte\b/i.test(xml) ? "NO_TIME" : "EMPTY");
  // Nazwa i typ śladu leżą przed pierwszym segmentem.
  const firstSeg = xml.slice(trkStart).search(/<(?:[\w-]+:)?trkseg\b/i);
  const trkHead = xml.slice(trkStart, firstSeg < 0 ? undefined : trkStart + firstSeg);
  const title = tagText(trkHead, "name") || null;
  const sport = gpxSport(tagText(trkHead, "type"));

  const raw: { ms: number; sample: Omit<ActivitySample, "t"> }[] = [];
  let points = 0;
  for (const m of xml.slice(trkStart).matchAll(POINT_RE)) {
    points++;
    const attrs = m[1] ?? "";
    const body = m[2] ?? "";
    const time = tagText(body, "time");
    const ms = time ? parseXmlTime(time) : NaN;
    if (!isPlausibleActivityTime(ms)) continue;
    const sample: Omit<ActivitySample, "t"> = {};
    const lat = attrNumber(attrs, "lat");
    const lon = attrNumber(attrs, "lon");
    if (lat !== undefined && lon !== undefined && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && !(lat === 0 && lon === 0)) {
      sample.lat = lat;
      sample.lon = lon;
    }
    const ele = tagNumber(body, "ele");
    if (ele !== undefined) sample.ele = ele;
    const hr = tagNumber(body, "hr|heartrate");
    if (hr !== undefined && hr > 0) sample.hr = hr;
    const cad = tagNumber(body, "cad|cadence|runcadence");
    if (cad !== undefined && cad > 0) sample.cad = cad;
    const pow = tagNumber(body, "power|watts");
    if (pow !== undefined && pow >= 0) sample.pow = pow;
    const spd = tagNumber(body, "speed");
    if (spd !== undefined && spd >= 0) sample.spd = spd;
    sanitizeSampleValues(sample);
    raw.push({ ms, sample });
  }

  if (points === 0) throw new ActivityParseError("EMPTY");
  if (raw.length === 0) throw new ActivityParseError("NO_TIME");

  raw.sort((a, b) => a.ms - b.ms);
  const startMs = raw[0]!.ms;
  const samples = normalizeRunCadence(
    raw.map(({ ms, sample }) => ({ t: (ms - startMs) / 1000, ...sample })),
    sport,
  );

  return {
    format: "gpx",
    sport,
    title,
    startedAt: new Date(startMs).toISOString(),
    samples,
    laps: [],
    device: {},
  };
}

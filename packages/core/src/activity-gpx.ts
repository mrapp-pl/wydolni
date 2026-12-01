// Parser GPX bez DOMParser (działa w przeglądarce, Node i React Native/Hermes).
// Czyta ślady <trk>/<trkseg>/<trkpt> z czasem, wysokością i rozszerzeniami Garmin/Strava
// (tętno, kadencja, moc). Plik bez czasu w punktach to trasa, nie trening — odrzucamy go.

import {
  ActivityParseError,
  MAX_ACTIVITY_POINTS,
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

// Wyszukiwanie elementów skanem liniowym (indexOf), nie wyrażeniem `<a>([\s\S]*?)</a>` z flagą g: przy wielu
// otwarciach bez zamknięcia każda próba regexu przewijała tekst do końca — kwadratowy czas (DoS na publicznej trasie).
// Zachowanie jak dawnego regexu `<(?:[\w-]+:)?(?:nazwy)\b([^>]*)>([\s\S]*?)</(?:[\w-]+:)?(?:nazwy)>` z flagą i.

const GT = 62; // >
const SLASH = 47; // /
const COLON = 58; // :

/** \w (ASCII), jak w regexie bez flagi u. */
function isWordCode(c: number): boolean {
  return (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95;
}

/** Nazwy rozdzielone „|” (jak alternatywa w regexie), małymi literami ASCII. */
const nameLists = new Map<string, readonly string[]>();
function nameList(names: string): readonly string[] {
  let list = nameLists.get(names);
  if (!list) {
    list = names.split("|").map((n) => n.toLowerCase());
    // nazwy to stałe z kodu parserów — mała pamięć podręczna; limit chroni przed wywołaniem z dowolnymi nazwami
    if (nameLists.size < 256) nameLists.set(names, list);
  }
  return list;
}

/** Indeks nazwy z listy stojącej od `at` (bez rozróżniania wielkości liter ASCII), po której `follows` jest spełnione; -1 gdy brak. */
function matchName(xml: string, at: number, names: readonly string[], follows: (i: number) => boolean): number {
  for (let n = 0; n < names.length; n++) {
    const name = names[n]!;
    if (at + name.length > xml.length) continue;
    let k = 0;
    while (k < name.length) {
      let c = xml.charCodeAt(at + k);
      if (c >= 65 && c <= 90) c += 32;
      if (c !== name.charCodeAt(k)) break;
      k++;
    }
    if (k === name.length && follows(at + k)) return n;
  }
  return -1;
}

interface NameMatch {
  /** pozycja za nazwą */
  end: number;
  /** dopasowana nazwa z listy (małe litery) */
  name: string;
}

/** Nazwa po `<` lub `</` z opcjonalnym prefiksem przestrzeni nazw `[\w-]+:` — najpierw z prefiksem, potem bez (kolejność regexu). */
function nameAt(xml: string, from: number, names: readonly string[], follows: (i: number) => boolean): NameMatch | null {
  let j = from;
  while (j < xml.length) {
    const c = xml.charCodeAt(j);
    if (!isWordCode(c) && c !== 45) break;
    j++;
  }
  if (j > from && xml.charCodeAt(j) === COLON) {
    const n = matchName(xml, j + 1, names, follows);
    if (n >= 0) return { end: j + 1 + names[n]!.length, name: names[n]! };
  }
  const n = matchName(xml, from, names, follows);
  return n >= 0 ? { end: from + names[n]!.length, name: names[n]! } : null;
}

/** Otwarcie `<(ns:)?nazwa\b` od pozycji `from`: koniec nazwy i dopasowana nazwa. */
function findOpenTag(xml: string, names: readonly string[], from: number): NameMatch | null {
  const wordEnds = (i: number) => i >= xml.length || !isWordCode(xml.charCodeAt(i));
  for (let lt = xml.indexOf("<", from); lt >= 0; lt = xml.indexOf("<", lt + 1)) {
    const match = nameAt(xml, lt + 1, names, wordEnds);
    if (match) return match;
  }
  return null;
}

/** Zamknięcie `</(ns:)?nazwa>` od pozycji `from`: początek `</` i pozycja za `>`. */
function findCloseTag(xml: string, names: readonly string[], from: number): { start: number; end: number } | null {
  const gtFollows = (i: number) => xml.charCodeAt(i) === GT;
  for (let lt = xml.indexOf("</", from); lt >= 0; lt = xml.indexOf("</", lt + 2)) {
    const match = nameAt(xml, lt + 2, names, gtFollows);
    if (match) return { start: lt, end: match.end + 1 };
  }
  return null;
}

export interface XmlElement {
  /** tekst między nazwą a `>` (atrybuty) */
  attrs: string;
  /** treść do pierwszego zamknięcia; "" dla elementu samozamykającego */
  body: string;
  /** dopasowana nazwa z listy (małe litery) */
  name: string;
}

/**
 * Kolejne elementy o nazwie (z dowolnym prefiksem przestrzeni nazw), w czasie liniowym względem długości tekstu.
 * `selfClosing`: akceptuj też `<nazwa … />`. Otwarcie bez zamknięcia kończy skan (dalej żadne zamknięcie już się
 * nie znajdzie) — zamiast przewijać tekst od nowa przy każdym kolejnym otwarciu.
 */
export function* xmlElements(xml: string, names: string, options: { selfClosing?: boolean } = {}): Generator<XmlElement> {
  const list = nameList(names);
  let pos = 0;
  let closesLeft = true;
  for (;;) {
    const open = findOpenTag(xml, list, pos);
    if (!open) return;
    const gt = xml.indexOf(">", open.end);
    if (gt < 0) return;
    if (options.selfClosing && gt > open.end && xml.charCodeAt(gt - 1) === SLASH) {
      yield { attrs: xml.slice(open.end, gt - 1), body: "", name: open.name };
      pos = gt + 1;
      continue;
    }
    const close = closesLeft ? findCloseTag(xml, list, gt + 1) : null;
    if (!close) {
      // bez zamknięcia: dalej mogą pasować już tylko elementy samozamykające
      if (!options.selfClosing) return;
      closesLeft = false;
      pos = gt + 1;
      continue;
    }
    yield { attrs: xml.slice(open.end, gt), body: xml.slice(gt + 1, close.start), name: open.name };
    pos = close.end;
  }
}

/**
 * Pierwszy znacznik otwierający o nazwie od `from`: zakres atrybutów [attrsStart, attrsEnd) — do `>` albo do końca
 * tekstu, gdy `>` brak — i pozycja za znacznikiem.
 */
export function openTag(xml: string, names: string, from = 0): { attrsStart: number; attrsEnd: number; next: number } | null {
  const open = findOpenTag(xml, nameList(names), from);
  if (!open) return null;
  const gt = xml.indexOf(">", open.end);
  return gt < 0 ? { attrsStart: open.end, attrsEnd: xml.length, next: xml.length } : { attrsStart: open.end, attrsEnd: gt, next: gt + 1 };
}

/** Treść pierwszego elementu o nazwie (z dowolnym prefiksem przestrzeni nazw). */
export function tagText(xml: string, names: string): string | undefined {
  const list = nameList(names);
  const open = findOpenTag(xml, list, 0);
  if (!open) return undefined;
  const gt = xml.indexOf(">", open.end);
  if (gt < 0) return undefined;
  // pierwsze otwarcie bez zamknięcia: dalsze otwarcia też go nie mają (jak dawny regex)
  const close = findCloseTag(xml, list, gt + 1);
  return close ? decodeXml(xml.slice(gt + 1, close.start)) : undefined;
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
  for (const { attrs, body } of xmlElements(xml.slice(trkStart), "trkpt", { selfClosing: true })) {
    if (++points > MAX_ACTIVITY_POINTS) throw new ActivityParseError("TOO_BIG");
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

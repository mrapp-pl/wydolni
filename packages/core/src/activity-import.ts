// Rozpoznanie pliku z zegarka (FIT, GPX albo TCX) po zawartości i nazwie, parsowanie do wspólnego modelu.
// Wspólne dla web (File z przeciągnięcia) i mobile (expo-document-picker): oba dają bajty pliku.

import { parseGpx } from "./activity-gpx";
import { parseTcx } from "./activity-tcx";
import { ActivityParseError, type ParsedActivity } from "./activity-model";

/** Limit rozmiaru pliku (maraton z zapisem co 1 s to zwykle < 10 MB GPX, < 2 MB FIT). */
export const MAX_ACTIVITY_FILE_MB = 30;

export type ActivityFileKind = "fit" | "gpx" | "tcx";

/** Rodzaj pliku: najpierw nagłówek ".FIT", potem znacznik <gpx, na końcu rozszerzenie nazwy. */
export function detectActivityFile(fileName: string, bytes: Uint8Array): ActivityFileKind | null {
  if (bytes.length >= 12 && bytes[8] === 0x2e && bytes[9] === 0x46 && bytes[10] === 0x49 && bytes[11] === 0x54) return "fit";
  const head = decodeActivityText(bytes.subarray(0, Math.min(bytes.length, 4096)));
  if (/<(?:[\w-]+:)?gpx\b/i.test(head)) return "gpx";
  if (/<(?:[\w-]+:)?TrainingCenterDatabase\b/.test(head)) return "tcx";
  const ext = /\.([a-z0-9]+)$/i.exec(fileName.trim())?.[1]?.toLowerCase();
  return ext === "fit" || ext === "gpx" || ext === "tcx" ? ext : null;
}

type TextDecoderCtor = new (label?: string) => { decode(input: Uint8Array): string };

/** UTF-8 → tekst: TextDecoder (przeglądarka, Node, Expo), a bez niego prosty dekoder UTF-8. */
export function decodeUtf8(bytes: Uint8Array): string {
  const Decoder = (globalThis as { TextDecoder?: TextDecoderCtor }).TextDecoder;
  if (Decoder) return new Decoder("utf-8").decode(bytes);
  let out = "";
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i]!;
    let cp: number;
    let len: number;
    if (b < 0x80) [cp, len] = [b, 1];
    else if (b >> 5 === 0x6) [cp, len] = [b & 0x1f, 2];
    else if (b >> 4 === 0xe) [cp, len] = [b & 0x0f, 3];
    else [cp, len] = [b & 0x07, 4];
    for (let k = 1; k < len; k++) cp = (cp << 6) | ((bytes[i + k] ?? 0) & 0x3f);
    out += String.fromCodePoint(cp);
    i += len;
  }
  return out;
}

/** UTF-16 (LE/BE) → tekst; bez TextDecoder, bo Hermes go nie ma dla każdej etykiety. Nieparzysty ostatni bajt ignorujemy. */
function decodeUtf16(bytes: Uint8Array, littleEndian: boolean): string {
  let out = "";
  const units: number[] = [];
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    units.push(littleEndian ? bytes[i]! | (bytes[i + 1]! << 8) : (bytes[i]! << 8) | bytes[i + 1]!);
    if (units.length === 4096) {
      out += String.fromCharCode(...units);
      units.length = 0;
    }
  }
  return out + String.fromCharCode(...units);
}

/** Tekst pliku XML: UTF-16 po BOM-ie, w przeciwnym razie UTF-8 (BOM UTF-8 usuwany). */
export function decodeActivityText(bytes: Uint8Array): string {
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) return decodeUtf16(bytes.subarray(2), true);
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) return decodeUtf16(bytes.subarray(2), false);
  const text = decodeUtf8(bytes);
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

/** ZIP (PK\x03\x04) albo GZIP (1f 8b): plik trzeba najpierw rozpakować. */
function isArchive(bytes: Uint8Array): boolean {
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) return true;
  return bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

export interface ParseActivityOptions {
  /**
   * Dekoder FIT (`parseFit` z `./activity-fit`). Celowo wstrzykiwany, nie importowany: licencja Garmin FIT SDK
   * (pkt 2c) nie pozwala udostępniać SDK osobom trzecim, więc kod SDK działa tylko na naszym serwerze
   * (apps/web/src/app/api/activities/parse). Przeglądarka i telefon parsują sami tylko GPX.
   */
  parseFit?: (bytes: Uint8Array) => ParsedActivity;
}

/** Parsuje plik aktywności; rzuca ActivityParseError (UNSUPPORTED, gdy to ani FIT, GPX, ani TCX; FIT_SERVER_ONLY bez dekodera FIT). */
export function parseActivityFile(fileName: string, bytes: Uint8Array, options: ParseActivityOptions = {}): ParsedActivity {
  if (bytes.length === 0) throw new ActivityParseError("EMPTY");
  if (bytes.length > MAX_ACTIVITY_FILE_MB * 1024 * 1024) throw new ActivityParseError("TOO_BIG");
  if (isArchive(bytes)) throw new ActivityParseError("ARCHIVE");
  const kind = detectActivityFile(fileName, bytes);
  if (kind === "fit") {
    if (!options.parseFit) throw new ActivityParseError("FIT_SERVER_ONLY");
    return options.parseFit(bytes);
  }
  if (kind === "gpx") return parseGpx(decodeActivityText(bytes));
  if (kind === "tcx") return parseTcx(decodeActivityText(bytes));
  throw new ActivityParseError("UNSUPPORTED");
}

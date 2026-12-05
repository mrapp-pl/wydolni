// Writing a ZIP with stored (uncompressed) entries. Pure and dependency-free; FIT workouts are tiny,
// so skipping DEFLATE keeps this simple and lets any unzip tool or watch app open the result.
// Limits match the reader in `activity-zip.ts` (no ZIP64).

import { crc32 } from "./activity-zip";

export interface ZipFileInput {
  /** ASCII path inside the archive, no leading slash. */
  name: string;
  bytes: Uint8Array;
}

const MAX_ENTRIES = 0xfffe;
const MAX_TOTAL = 0xfffffff0;

const encoder = new TextEncoder();

/** DOS date/time (local fields of `date`, years 1980–2107). */
function dosDateTime(date: Date): { time: number; day: number } {
  const y = Math.min(2107, Math.max(1980, date.getUTCFullYear()));
  return {
    time: (date.getUTCHours() << 11) | (date.getUTCMinutes() << 5) | (date.getUTCSeconds() >> 1),
    day: ((y - 1980) << 9) | ((date.getUTCMonth() + 1) << 5) | date.getUTCDate(),
  };
}

/** Builds a ZIP archive (method 0). Entry order is preserved; the timestamp is UTC so output is deterministic. */
export function writeZip(files: readonly ZipFileInput[], options: { modified: Date }): Uint8Array {
  if (files.length > MAX_ENTRIES) throw new RangeError("too many entries");
  const { time, day } = dosDateTime(options.modified);
  const locals: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = encoder.encode(f.name);
    const crc = crc32(f.bytes);
    const local = new Uint8Array(30 + name.length + f.bytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 names
    lv.setUint16(8, 0, true);
    lv.setUint16(10, time, true);
    lv.setUint16(12, day, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, f.bytes.length, true);
    lv.setUint32(22, f.bytes.length, true);
    lv.setUint16(26, name.length, true);
    lv.setUint16(28, 0, true);
    local.set(name, 30);
    local.set(f.bytes, 30 + name.length);

    const cd = new Uint8Array(46 + name.length);
    const cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, time, true);
    cv.setUint16(14, day, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, f.bytes.length, true);
    cv.setUint32(24, f.bytes.length, true);
    cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true);
    cd.set(name, 46);

    locals.push(local);
    central.push(cd);
    offset += local.length;
    if (offset > MAX_TOTAL) throw new RangeError("archive too large");
  }
  const cdSize = central.reduce((n, c) => n + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);

  const out = new Uint8Array(offset + cdSize + 22);
  let p = 0;
  for (const part of [...locals, ...central, end]) {
    out.set(part, p);
    p += part.length;
  }
  return out;
}

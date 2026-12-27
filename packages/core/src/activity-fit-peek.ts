// A few facts from a FIT file without decoding it: what kind of file it is, when the workout started, how far it was
// and how hard the runner rated it. The full decode runs on our server (Garmin FIT SDK licence, `activity-fit.ts`);
// this reader walks the record headers of the file itself and contains no SDK code, so it may run in the browser.
//
// A Garmin account export holds thousands of FIT files that are not workouts (daily monitoring, settings), and an
// import that is started again meets every file it has already saved. Both are recognised here and never uploaded.

import { fitRpe } from "./activity-garmin";

export interface FitPeek {
  /** `file_id.type`; 4 = activity, null = not stated */
  type: number | null;
  /** start of the first session, ISO 8601 UTC */
  startedAt: string | null;
  /** distance of the first session, m; null = not recorded */
  distanceM: number | null;
  /** effort rating given on the watch, 1–10 */
  rpe: number | null;
}

export const FIT_TYPE_ACTIVITY = 4;

const FIT_EPOCH_MS = Date.UTC(1989, 11, 31);
const MESG_FILE_ID = 0;
const MESG_SESSION = 18;

interface Definition {
  mesg: number;
  bigEndian: boolean;
  fields: { num: number; size: number }[];
  size: number;
}

function unsigned(b: Uint8Array, at: number, size: number, bigEndian: boolean): number | null {
  if (size !== 1 && size !== 2 && size !== 4) return null;
  let value = 0;
  for (let i = 0; i < size; i++) value = value * 256 + b[at + (bigEndian ? i : size - 1 - i)]!;
  // all bits set = "no value" in FIT
  return value === 256 ** size - 1 ? null : value;
}

function readFields(b: Uint8Array, at: number, def: Definition): Map<number, number | null> {
  const out = new Map<number, number | null>();
  let p = at;
  for (const f of def.fields) {
    out.set(f.num, unsigned(b, p, f.size, def.bigEndian));
    p += f.size;
  }
  return out;
}

/** null = not a FIT file. A cut or damaged file gives what could be read before the damage. */
export function peekFit(bytes: Uint8Array): FitPeek | null {
  if (bytes.length < 12 || bytes[8] !== 0x2e || bytes[9] !== 0x46 || bytes[10] !== 0x49 || bytes[11] !== 0x54) return null;
  const peek: FitPeek = { type: null, startedAt: null, distanceM: null, rpe: null };
  const headerSize = bytes[0]!;
  const end = Math.min(bytes.length, headerSize + unsignedOrZero(bytes, 4));
  const defs = new Map<number, Definition>();
  for (let p = headerSize; p < end; ) {
    const head = bytes[p++]!;
    if ((head & 0x80) === 0 && (head & 0x40) !== 0) {
      if (p + 5 > end) break;
      const bigEndian = bytes[p + 1] === 1;
      const mesg = bigEndian ? bytes[p + 2]! * 256 + bytes[p + 3]! : bytes[p + 2]! + bytes[p + 3]! * 256;
      const count = bytes[p + 4]!;
      p += 5;
      const fields: Definition["fields"] = [];
      let size = 0;
      for (let i = 0; i < count && p + 3 <= end; i++, p += 3) {
        fields.push({ num: bytes[p]!, size: bytes[p + 1]! });
        size += bytes[p + 1]!;
      }
      // developer fields only add bytes to skip
      if ((head & 0x20) !== 0 && p < end) {
        const extra = bytes[p++]!;
        for (let i = 0; i < extra && p + 3 <= end; i++, p += 3) size += bytes[p + 1]!;
      }
      defs.set(head & 0x0f, { mesg, bigEndian, fields, size });
      continue;
    }
    const def = defs.get((head & 0x80) !== 0 ? (head >> 5) & 0x03 : head & 0x0f);
    if (!def || p + def.size > end) break;
    if (def.mesg === MESG_FILE_ID && peek.type === null) {
      peek.type = readFields(bytes, p, def).get(0) ?? null;
      // the rest of a file that is not a workout does not matter
      if (peek.type !== null && peek.type !== FIT_TYPE_ACTIVITY) return peek;
    } else if (def.mesg === MESG_SESSION) {
      const f = readFields(bytes, p, def);
      const start = f.get(2) ?? null;
      const distance = f.get(9) ?? null;
      if (start !== null) peek.startedAt = new Date(FIT_EPOCH_MS + start * 1000).toISOString();
      if (distance !== null) peek.distanceM = distance / 100;
      peek.rpe = fitRpe(f.get(193));
      return peek;
    }
    p += def.size;
  }
  return peek;
}

const unsignedOrZero = (b: Uint8Array, at: number): number => b[at]! + b[at + 1]! * 256 + b[at + 2]! * 65_536 + b[at + 3]! * 16_777_216;

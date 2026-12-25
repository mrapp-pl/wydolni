// Strength training: the coach's short spreadsheet notation <-> structured values.
// Pure functions, no throwing: invalid text gives `parsed: null` and the raw text is always kept.
// Empty input and "-" give `{ kind: "none" }` (valid, nothing prescribed). Plan: docs/plans/strength-training.md §1–2.

export interface Notation<T> {
  raw: string;
  parsed: T | null;
}

const NONE = { kind: "none" } as const;
export type NoneValue = typeof NONE;

function isBlank(text: string): boolean {
  return text === "" || text === "-" || text === "–" || text === "—";
}

function num(text: string): number {
  return Number(text.replace(",", "."));
}

// ---------- reps ----------

/** `6`, `8+8` (per side), `20m+20m` (distance per side), `20m` (distance). */
export type RepsValue =
  | NoneValue
  | { kind: "reps" | "distance"; first: number; second: number | null; perSide: boolean };

export function parseReps(raw: string): Notation<RepsValue> {
  const t = raw.trim().toLowerCase();
  if (isBlank(t)) return { raw, parsed: NONE };
  const m = /^(\d{1,3})\s*(m)?(?:\s*\+\s*(\d{1,3})\s*(m)?)?$/.exec(t);
  if (!m) return { raw, parsed: null };
  const first = Number(m[1]);
  const distance = m[2] !== undefined;
  const hasSecond = m[3] !== undefined;
  if (first === 0) return { raw, parsed: null };
  if (hasSecond && (Number(m[3]) === 0 || (m[4] !== undefined) !== distance)) return { raw, parsed: null };
  return {
    raw,
    parsed: {
      kind: distance ? "distance" : "reps",
      first,
      second: hasSecond ? Number(m[3]) : null,
      perSide: hasSecond,
    },
  };
}

export function formatReps(raw: string): string {
  const { parsed } = parseReps(raw);
  if (parsed === null) return raw.trim();
  if (parsed.kind === "none") return "";
  const unit = parsed.kind === "distance" ? " m" : "";
  return parsed.second === null ? `${parsed.first}${unit}` : `${parsed.first}+${parsed.second}${unit}`;
}

// ---------- sets ----------

export type SetsValue = NoneValue | { kind: "sets"; count: number };

export function parseSets(raw: string): Notation<SetsValue> {
  const t = raw.trim();
  if (isBlank(t)) return { raw, parsed: NONE };
  if (!/^\d{1,2}$/.test(t) || Number(t) === 0) return { raw, parsed: null };
  return { raw, parsed: { kind: "sets", count: Number(t) } };
}

// ---------- RIR (reps in reserve) ----------

export type RirValue = NoneValue | { kind: "rir"; value: number };

/** `rir1`, `RIR 2`, `rir0`…`rir5`; the field is already called RIR, so a plain `2` is the same. */
export function parseRir(raw: string): Notation<RirValue> {
  const t = raw.trim().toLowerCase();
  if (isBlank(t)) return { raw, parsed: NONE };
  const m = /^(?:rir\s*)?([0-5])$/.exec(t);
  if (!m) return { raw, parsed: null };
  return { raw, parsed: { kind: "rir", value: Number(m[1]) } };
}

// ---------- tempo ----------

export type TempoPhase = number | "X";
/** `2011`: eccentric · bottom pause · concentric · top pause, seconds; `X` = explosive. */
export type TempoValue = NoneValue | { kind: "tempo"; eccentric: TempoPhase; bottom: TempoPhase; concentric: TempoPhase; top: TempoPhase };

export function parseTempo(raw: string): Notation<TempoValue> {
  const t = raw.trim().toUpperCase();
  if (isBlank(t)) return { raw, parsed: NONE };
  const compact = /^[0-9X]{4}$/.test(t) ? t : /^[0-9X][-.][0-9X][-.][0-9X][-.][0-9X]$/.test(t) ? t.replace(/[-.]/g, "") : null;
  if (compact === null) return { raw, parsed: null };
  const [e, b, c, p] = [...compact].map((ch): TempoPhase => (ch === "X" ? "X" : Number(ch)));
  return { raw, parsed: { kind: "tempo", eccentric: e as TempoPhase, bottom: b as TempoPhase, concentric: c as TempoPhase, top: p as TempoPhase } };
}

export function formatTempo(raw: string): string {
  const { parsed } = parseTempo(raw);
  if (parsed === null) return raw.trim();
  if (parsed.kind === "none") return "";
  return `${parsed.eccentric}${parsed.bottom}${parsed.concentric}${parsed.top}`;
}

// ---------- rest ----------

/** `180s`, `3min`, `(30s)150s` = 30 s between sides, 150 s between sets. */
export type RestValue = NoneValue | { kind: "rest"; betweenSetsS: number | null; betweenSidesS: number | null };

function parseSeconds(text: string): number | null {
  const m = /^(\d+(?:[.,]\d+)?)\s*(s|sek|min)?$/.exec(text.trim());
  if (!m) return null;
  const value = num(m[1] as string);
  const seconds = m[2] === "min" ? value * 60 : value;
  if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 3600) return null;
  return Math.round(seconds);
}

export function parseRest(raw: string): Notation<RestValue> {
  const t = raw.trim().toLowerCase();
  if (isBlank(t)) return { raw, parsed: NONE };
  const m = /^\(([^)]*)\)\s*(.*)$/.exec(t);
  if (m) {
    const sides = parseSeconds(m[1] as string);
    const sets = (m[2] as string) === "" ? null : parseSeconds(m[2] as string);
    if (sides === null || ((m[2] as string) !== "" && sets === null)) return { raw, parsed: null };
    return { raw, parsed: { kind: "rest", betweenSetsS: sets, betweenSidesS: sides } };
  }
  const sets = parseSeconds(t);
  if (sets === null) return { raw, parsed: null };
  return { raw, parsed: { kind: "rest", betweenSetsS: sets, betweenSidesS: null } };
}

function formatSecondsPl(s: number): string {
  return s >= 120 && s % 60 === 0 ? `${s / 60} min` : `${s} s`;
}

/** Seconds for the rest timer: between sides when `afterSide` (unilateral, first side done), otherwise between sets. */
export function restTimerSeconds(raw: string, afterSide = false): number | null {
  const { parsed } = parseRest(raw);
  if (parsed === null || parsed.kind === "none") return null;
  if (afterSide && parsed.betweenSidesS !== null) return parsed.betweenSidesS;
  return parsed.betweenSetsS;
}

export function formatRest(raw: string): string {
  const { parsed } = parseRest(raw);
  if (parsed === null) return raw.trim();
  if (parsed.kind === "none") return "";
  const sets = parsed.betweenSetsS === null ? "" : `przerwa ${formatSecondsPl(parsed.betweenSetsS)}`;
  if (parsed.betweenSidesS === null) return sets;
  const sides = `${formatSecondsPl(parsed.betweenSidesS)} między stronami`;
  return sets === "" ? `przerwa ${sides}` : `${sets} (${sides})`;
}

// ---------- load ----------

/** `30kg`, `2x8kg` (two implements of 8 kg), `2,5 kg`, `bw` / `masa ciała`; `-` and empty = not set. */
export type LoadValue =
  | NoneValue
  | { kind: "bodyweight" }
  | { kind: "kg"; eachKg: number; count: number; totalKg: number };

export function parseLoad(raw: string): Notation<LoadValue> {
  const t = raw.trim().toLowerCase();
  if (isBlank(t)) return { raw, parsed: NONE };
  if (/^(bw|bodyweight|mc|masa ciała|ciężar ciała)$/.test(t)) return { raw, parsed: { kind: "bodyweight" } };
  const m = /^(?:(\d{1,2})\s*[x×]\s*)?(\d{1,3}(?:[.,]\d{1,2})?)\s*kg$/.exec(t);
  if (!m) return { raw, parsed: null };
  const count = m[1] === undefined ? 1 : Number(m[1]);
  const eachKg = num(m[2] as string);
  if (count === 0 || eachKg <= 0) return { raw, parsed: null };
  return { raw, parsed: { kind: "kg", eachKg, count, totalKg: Math.round(eachKg * count * 100) / 100 } };
}

export function formatKg(kg: number): string {
  return `${String(Math.round(kg * 100) / 100).replace(".", ",")} kg`;
}

export function formatLoad(raw: string): string {
  const { parsed } = parseLoad(raw);
  if (parsed === null) return raw.trim();
  if (parsed.kind === "none") return "";
  if (parsed.kind === "bodyweight") return "masa ciała";
  return parsed.count === 1 ? formatKg(parsed.eachKg) : `${parsed.count} × ${formatKg(parsed.eachKg)}`;
}

// ---------- whole prescription ----------

export interface PrescriptionText {
  repsText: string;
  sets: string | number | null;
  rir?: string;
  tempo?: string;
  restText?: string;
}

/** One-line Polish summary: `3 × 8+8 · RIR 2 · 2011 · przerwa 150 s (30 s między stronami)`. Unparsable parts show the raw text. */
export function formatPrescription(p: PrescriptionText): string {
  const setsRaw = p.sets === null ? "" : String(p.sets);
  const setsParsed = parseSets(setsRaw).parsed;
  const reps = formatReps(p.repsText);
  const setsText = setsParsed?.kind === "sets" ? String(setsParsed.count) : setsRaw.trim();
  const head = setsText !== "" && reps !== "" ? `${setsText} × ${reps}` : setsText !== "" ? `${setsText} serie` : reps;
  const rir = parseRir(p.rir ?? "");
  const rirText = rir.parsed === null ? (p.rir ?? "").trim() : rir.parsed.kind === "rir" ? `RIR ${rir.parsed.value}` : "";
  const parts = [head, rirText, formatTempo(p.tempo ?? ""), formatRest(p.restText ?? "")];
  return parts.filter((x) => x !== "").join(" · ");
}

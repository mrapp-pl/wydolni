// Wiersze treningu siłowego z urządzenia → kolumny tabel `strength_*` (migracje 20261210080100 i 20261214090000).
// Tryb lokalny nie ma ograniczeń bazy (długość pól, tylko https w linku, zakresy liczb), a jeden odrzucony wiersz
// zatrzymałby całe przeniesienie z urządzenia na konto. Dlatego wartości przycinamy do limitów kolumn; tekstów
// trenera nie „poprawiamy” poza tym (surowy zapis zostaje). Czysta funkcja — bez zależności od klienta bazy.

type Row = Record<string, unknown>;

export type StrengthTable =
  | "strength_programs"
  | "strength_sessions"
  | "strength_prescriptions"
  | "strength_exercise_logs"
  | "strength_set_logs"
  | "strength_library";

/** Maksymalna długość pól tekstowych (znaki) — jak `check (char_length(...))` w migracji. */
const TEXT_LIMITS: Readonly<Record<StrengthTable, Readonly<Record<string, number>>>> = {
  strength_programs: { title: 120, notes: 2000 },
  strength_sessions: { label: 40 },
  strength_prescriptions: {
    exercise: 120, catalog_key: 80, reps_text: 40, rir: 20, tempo: 20, rest_text: 40, load_text: 40, coach_comment: 1000,
  },
  strength_exercise_logs: { substitute: 120, athlete_note: 2000, coach_reply: 2000 },
  strength_set_logs: {},
  strength_library: { name: 120, group_name: 80, catalog_key: 80 },
};

/** Zakresy liczb [min, max]; poza zakresem wartość jest przycinana (`nullable`: poza zakresem → null). */
const NUMBER_RANGES: Readonly<Record<StrengthTable, Readonly<Record<string, { min: number; max: number; nullable?: boolean }>>>> = {
  strength_programs: { weeks: { min: 1, max: 52 } },
  strength_sessions: { week: { min: 1, max: 52 }, position: { min: 0, max: 32767 } },
  strength_prescriptions: { position: { min: 0, max: 32767 }, sets: { min: 1, max: 30, nullable: true } },
  strength_exercise_logs: {},
  strength_set_logs: {
    set_no: { min: 1, max: 60 },
    reps_done: { min: 0, max: 1000 },
    distance_m: { min: 0, max: 100000 },
    load_kg: { min: 0, max: 1000 },
    rir: { min: 0, max: 10 },
  },
  strength_library: {},
};

/** Columns of whole numbers. A value like RIR 1.5 typed on the device would be refused together with everything else. */
const WHOLE: ReadonlySet<string> = new Set(["weeks", "week", "position", "sets", "set_no", "reps_done", "rir"]);

/** Link do filmu: baza przyjmuje tylko https (do 500 znaków); `http://` podnosimy do https, resztę zostawiamy pustą. */
export function dbVideoUrl(value: string): string {
  const url = value.trim().replace(/^http:\/\//i, "https://");
  return /^https:\/\//i.test(url) && url.length <= 500 ? url : "";
}

const clip = (value: string, max: number) => Array.from(value).slice(0, max).join("");

/** Wiersz lokalny gotowy do zapisu w tabeli (kopia; pola, których nie znamy, przechodzą bez zmian). */
export function strengthRowForDb(table: StrengthTable, row: Row): Row {
  const out: Row = { ...row };
  for (const [field, max] of Object.entries(TEXT_LIMITS[table])) {
    const value = out[field];
    if (typeof value === "string") out[field] = clip(value, max);
  }
  for (const [field, range] of Object.entries(NUMBER_RANGES[table])) {
    const raw = out[field];
    if (typeof raw !== "number" || !Number.isFinite(raw)) continue;
    const value = WHOLE.has(field) ? Math.round(raw) : raw;
    if (range.nullable && (value < range.min || value > range.max)) out[field] = null;
    else out[field] = Math.min(range.max, Math.max(range.min, value));
  }
  // The editor saves a new row before its name is typed, and the column refuses an empty text: a row without a name is
  // stored as one space. `toPrescription` gives it back as empty.
  if (table === "strength_prescriptions" && typeof out.exercise === "string" && out.exercise.trim() === "") out.exercise = " ";
  if ((table === "strength_prescriptions" || table === "strength_library") && typeof out.video_url === "string") {
    out.video_url = dbVideoUrl(out.video_url);
  }
  return out;
}

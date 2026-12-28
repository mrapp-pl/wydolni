// Trening siłowy: programy, sesje, ćwiczenia, zapisy serii i własna biblioteka ćwiczeń (plan docs/plans/strength-training.md).
// Bez konta dane są w urządzeniu; po zalogowaniu te same kolekcje są tabelami konta (migracje 20261210080100 i
// 20261214090000). Liczenie (porównania, objętość, progresja) robi @wydolni/core.

import { ACCESSORY_LABEL, isAccessoryLabel, parseAccessoryLine } from "@wydolni/core/strength-accessory";
import {
  plannedSets,
  progressPrescription,
  type ExerciseHistoryEntry,
  type ProgressionOptions,
  type StrengthExerciseLog,
  type StrengthLogStatus,
  type StrengthPrescription,
  type StrengthProgram,
  type StrengthProgramStatus,
  type StrengthSession,
  type StrengthSetLog,
  type StrengthSide,
} from "@wydolni/core/strength";
import { isTrainable, strengthPlanToOpen } from "@wydolni/core/strength-session";
import { searchForm } from "@wydolni/core/search-text"; // not from strength-catalog: that brings the whole exercise list
import { historyLoggedAt, historyPrescription, historyWeekNumber, type HistorySession } from "@wydolni/core/strength-history-rows";
import type { LibraryEntry, LibraryEntryInput } from "@wydolni/core/strength-library";
import { localCollection, type BaseRow, type CollectionOptions } from "./collection";
import { LOCAL_USER_ID } from "./index";
import type { KeyValueStore } from "./store";

export interface StrengthProgramRow extends BaseRow {
  athlete_id: string;
  /** `null`, gdy konto autora (trenera) usunięto — program zostaje u sportowca. */
  author_id: string | null;
  title: string;
  starts_on: string | null;
  weeks: number;
  status: StrengthProgramStatus;
  notes: string;
}
export interface StrengthSessionRow extends BaseRow {
  program_id: string;
  week: number;
  label: string;
  position: number;
  planned_on: string | null;
}
export interface StrengthPrescriptionRow extends BaseRow {
  session_id: string;
  position: number;
  exercise: string;
  catalog_key: string | null;
  reps_text: string;
  sets: number | null;
  rir: string;
  tempo: string;
  rest_text: string;
  load_text: string;
  coach_comment: string;
  video_url: string;
  optional: boolean;
}
export interface StrengthExerciseLogRow extends BaseRow {
  prescription_id: string;
  athlete_id: string;
  status: StrengthLogStatus;
  substitute: string;
  athlete_note: string;
  coach_reply: string;
  logged_at: string;
}
export interface StrengthSetLogRow extends BaseRow {
  exercise_log_id: string;
  set_no: number;
  side: StrengthSide | null;
  reps_done: number | null;
  distance_m: number | null;
  load_kg: number | null;
  rir: number | null;
  done: boolean;
}

/** Własna biblioteka ćwiczeń (nazwa, film, grupa) — wklejona raz z arkusza, podpowiada nazwy i linki w planie. */
export interface StrengthLibraryRow extends BaseRow {
  owner_id: string;
  name: string;
  video_url: string;
  group_name: string;
  catalog_key: string | null;
}

export function toLibraryEntry(r: StrengthLibraryRow): LibraryEntry {
  return { id: r.id, name: r.name, videoUrl: r.video_url, group: r.group_name, catalogKey: r.catalog_key };
}

export type ProgramInput = { title: string; weeks?: number; starts_on?: string | null; notes?: string; status?: StrengthProgramStatus };
export type PrescriptionInput = Partial<
  Pick<StrengthPrescriptionRow, "catalog_key" | "reps_text" | "sets" | "rir" | "tempo" | "rest_text" | "load_text" | "coach_comment" | "video_url" | "optional">
> & { exercise: string };
export type PrescriptionPatch = Partial<PrescriptionInput>;
export interface SetLogInput {
  set_no: number;
  side?: StrengthSide | null;
  reps_done?: number | null;
  distance_m?: number | null;
  load_kg?: number | null;
  rir?: number | null;
  done?: boolean;
}

/** Cały program do wyświetlenia: sesje → ćwiczenia → zapis sportowca (typy z @wydolni/core). */
export type LoadedSession = {
  session: StrengthSession;
  items: Array<{ prescription: StrengthPrescription; log: StrengthExerciseLog | null }>;
};

/**
 * `sessions` = treningi (A, B, …); `accessory` = blok akcesoriów/mobilności po jednym na tydzień (sesja z zarezerwowaną
 * etykietą, bez nowej tabeli — zgłoszenie #2025). Blok nie jest „treningiem”: nie trafia do wyboru sesji ani do kart Dziś.
 */
export interface LoadedProgram {
  program: StrengthProgram;
  sessions: LoadedSession[];
  accessory: LoadedSession[];
}

/**
 * The program as the athlete trains it: without rows the coach opened but has not named yet, and without sessions that
 * have nothing to train (they could never be completed, so they would be offered for ever). The editor shows them all.
 */
export function programForAthlete(program: LoadedProgram): LoadedProgram {
  const sessions = program.sessions.map((s) => ({ ...s, items: s.items.filter(isTrainable) })).filter((s) => s.items.length > 0);
  return { ...program, sessions };
}

/** True when someone else (a coach) wrote the program: the author exists and is not the athlete. Own and orphaned plans are not. */
export function isCoachProgram(program: Pick<StrengthProgram, "athleteId" | "authorId">): boolean {
  return program.authorId !== null && program.authorId !== program.athleteId;
}

/**
 * Which of the user's plans a screen opens first: the one with a session today, else the nearest one ahead, else the
 * first. With one plan nothing more is read.
 */
export async function openingProgramId(
  repo: Pick<ReturnType<typeof createStrengthRepo>, "sessions">,
  programs: readonly Pick<StrengthProgram, "id">[],
  today: string,
): Promise<string | null> {
  const ids = programs.map((p) => p.id);
  if (ids.length < 2) return ids[0] ?? null;
  const rows = await repo.sessions.listIn("program_id", ids);
  return strengthPlanToOpen(ids, rows.map((s) => ({ programId: s.program_id, plannedOn: s.planned_on })), today);
}

const byPosition = <T extends { position: number }>(a: T, b: T) => a.position - b.position;

export function toProgram(r: StrengthProgramRow): StrengthProgram {
  return { id: r.id, athleteId: r.athlete_id, authorId: r.author_id, title: r.title, startsOn: r.starts_on, weeks: r.weeks, status: r.status, notes: r.notes };
}
export function toSession(r: StrengthSessionRow): StrengthSession {
  return { id: r.id, programId: r.program_id, week: r.week, label: r.label, position: r.position, plannedOn: r.planned_on };
}
export function toPrescription(r: StrengthPrescriptionRow): StrengthPrescription {
  return {
    id: r.id, sessionId: r.session_id, position: r.position, exercise: r.exercise.trim(), catalogKey: r.catalog_key, repsText: r.reps_text,
    sets: r.sets, rir: r.rir, tempo: r.tempo, restText: r.rest_text, loadText: r.load_text, coachComment: r.coach_comment,
    videoUrl: r.video_url, optional: r.optional,
  };
}
export function toSetLog(r: StrengthSetLogRow): StrengthSetLog {
  return { id: r.id, exerciseLogId: r.exercise_log_id, setNo: r.set_no, side: r.side, repsDone: r.reps_done, distanceM: r.distance_m, loadKg: r.load_kg, rir: r.rir, done: r.done };
}
export function toExerciseLog(r: StrengthExerciseLogRow, sets: StrengthSetLogRow[]): StrengthExerciseLog {
  return {
    id: r.id, prescriptionId: r.prescription_id, athleteId: r.athlete_id, status: r.status, substitute: r.substitute,
    athleteNote: r.athlete_note, coachReply: r.coach_reply, loggedAt: r.logged_at,
    sets: sets.filter((s) => s.exercise_log_id === r.id).map(toSetLog).sort((a, b) => a.setNo - b.setNo || (a.side ?? "").localeCompare(b.side ?? "")),
  };
}

export function createStrengthRepo(store: KeyValueStore, options: CollectionOptions = {}) {
  const programs = localCollection<StrengthProgramRow>(store, "strength_programs", options);
  const sessions = localCollection<StrengthSessionRow>(store, "strength_sessions", options);
  const prescriptions = localCollection<StrengthPrescriptionRow>(store, "strength_prescriptions", options);
  const exerciseLogs = localCollection<StrengthExerciseLogRow>(store, "strength_exercise_logs", options);
  const setLogs = localCollection<StrengthSetLogRow>(store, "strength_set_logs", options);
  const library = localCollection<StrengthLibraryRow>(store, "strength_library", options);
  const now = options.now ?? (() => new Date());

  async function sessionsOf(programId: string): Promise<StrengthSessionRow[]> {
    return (await sessions.list((s) => s.program_id === programId)).sort((a, b) => a.week - b.week || byPosition(a, b));
  }
  async function prescriptionsOf(sessionId: string): Promise<StrengthPrescriptionRow[]> {
    return (await prescriptions.list((p) => p.session_id === sessionId)).sort(byPosition);
  }
  async function removeLogsOf(prescriptionId: string): Promise<void> {
    for (const log of await exerciseLogs.list((l) => l.prescription_id === prescriptionId)) {
      for (const s of await setLogs.list((x) => x.exercise_log_id === log.id)) await setLogs.remove(s.id);
      await exerciseLogs.remove(log.id);
    }
  }
  async function removePrescription(id: string): Promise<void> {
    await removeLogsOf(id);
    await prescriptions.remove(id);
  }
  async function removeSession(id: string): Promise<void> {
    for (const p of await prescriptionsOf(id)) await removePrescription(p.id);
    await sessions.remove(id);
  }
  async function addPrescription(sessionId: string, input: PrescriptionInput): Promise<StrengthPrescriptionRow> {
    const existing = await prescriptionsOf(sessionId);
    return prescriptions.insert({
      session_id: sessionId,
      position: (existing[existing.length - 1]?.position ?? 0) + 1,
      exercise: input.exercise.trim(),
      catalog_key: input.catalog_key ?? null,
      reps_text: input.reps_text ?? "",
      sets: input.sets ?? null,
      rir: input.rir ?? "",
      tempo: input.tempo ?? "",
      rest_text: input.rest_text ?? "",
      load_text: input.load_text ?? "",
      coach_comment: input.coach_comment ?? "",
      video_url: input.video_url ?? "",
      optional: input.optional ?? false,
    });
  }
  async function ensureLog(prescriptionId: string): Promise<StrengthExerciseLogRow> {
    const found = (await exerciseLogs.list((l) => l.prescription_id === prescriptionId))[0];
    if (found) return found;
    return exerciseLogs.insert({
      prescription_id: prescriptionId, athlete_id: LOCAL_USER_ID, status: "partial", substitute: "", athlete_note: "",
      coach_reply: "", logged_at: now().toISOString(),
    });
  }

  return {
    programs, sessions, prescriptions, exerciseLogs, setLogs,

    /**
     * Gym history from a Strong / Hevy export (#2177) as logged sessions of one archived program titled `title`
     * (reused on a second import). Only existing columns; dates come from the file (`logged_at` at noon in Warsaw).
     * Importing twice is safe and also finishes an import that stopped halfway (e.g. full storage): a session with the
     * same day and workout name is reused and only its missing exercises, logs and sets are written; it counts as
     * skipped only when nothing was missing.
     */
    async importHistory(title: string, history: readonly HistorySession[]): Promise<{ added: number; skipped: number }> {
      const first = history[0]?.date;
      if (!first) return { added: 0, skipped: 0 };
      const existing = (await programs.list((p) => p.title === title.trim() && p.status === "archived"))[0];
      const program =
        existing ??
        (await programs.insert({ athlete_id: LOCAL_USER_ID, author_id: LOCAL_USER_ID, title: title.trim(), starts_on: history.reduce((min, h) => (h.date < min ? h.date : min), first), weeks: 1, status: "archived", notes: "" }));
      const known = await sessionsOf(program.id);
      const earliest = history.reduce((min, h) => (h.date < min ? h.date : min), first);
      let base = existing?.starts_on ?? earliest;
      if (existing && earliest < base) {
        // An earlier export than the saved history: move the start back and shift saved weeks so the order stays true.
        const shift = historyWeekNumber(earliest, base) - 1;
        if (shift > 0) {
          for (const s of known) {
            await sessions.update(s.id, { week: s.week + shift });
            s.week += shift;
          }
        }
        await programs.update(program.id, { starts_on: earliest });
        base = earliest;
      }
      let added = 0;
      let skipped = 0;
      for (const h of history) {
        const label = h.workout.trim().slice(0, 40) || "—";
        let session = known.find((s) => s.planned_on === h.date && s.label === label);
        let wrote = false;
        if (!session) {
          const week = Math.max(1, historyWeekNumber(base, h.date));
          const position = known.filter((s) => s.week === week).length + 1;
          session = await sessions.insert({ program_id: program.id, week, label, position, planned_on: h.date });
          known.push(session);
          wrote = true;
        }
        const existingRx = await prescriptionsOf(session.id);
        for (const [i, e] of h.exercises.entries()) {
          const rx = historyPrescription(e);
          let p = existingRx.find((r) => r.position === i + 1);
          if (!p) {
            p = await prescriptions.insert({
              session_id: session.id, position: i + 1, exercise: rx.exercise, catalog_key: rx.catalogKey, reps_text: rx.repsText, sets: rx.sets,
              rir: "", tempo: "", rest_text: "", load_text: rx.loadText, coach_comment: "", video_url: "", optional: false,
            });
            wrote = true;
          }
          const prescriptionId = p.id;
          let log = (await exerciseLogs.list((l) => l.prescription_id === prescriptionId))[0];
          if (!log) {
            log = await exerciseLogs.insert({
              prescription_id: p.id, athlete_id: LOCAL_USER_ID, status: "done", substitute: "", athlete_note: "", coach_reply: "", logged_at: historyLoggedAt(h.date),
            });
            wrote = true;
          }
          const logId = log.id;
          const savedSets = new Set((await setLogs.list((x) => x.exercise_log_id === logId)).map((x) => x.set_no));
          for (const [n, set] of e.sets.entries()) {
            if (savedSets.has(n + 1)) continue;
            await setLogs.insert({
              exercise_log_id: log.id, set_no: n + 1, side: null, reps_done: set.reps, distance_m: set.distanceM, load_kg: set.loadKg, rir: set.rir, done: true,
            });
            wrote = true;
          }
        }
        if (wrote) added++;
        else skipped++;
      }
      const lastWeek = Math.max(1, ...known.map((s) => s.week));
      if (lastWeek !== program.weeks) await programs.update(program.id, { weeks: lastWeek });
      return { added, skipped };
    },

    // ----- trener: plan -----
    /** Plans to show (editor, session, Today, calendar). Archived programs — e.g. imported history — stay out unless `includeArchived` (CSV export); their logs still feed `history()`. */
    listPrograms: async (opts: { includeArchived?: boolean } = {}) => (await programs.list(opts.includeArchived ? undefined : (p) => p.status !== "archived")).map(toProgram),

    createProgram(input: ProgramInput): Promise<StrengthProgramRow> {
      return programs.insert({
        athlete_id: LOCAL_USER_ID, author_id: LOCAL_USER_ID, title: input.title.trim(), starts_on: input.starts_on ?? null,
        weeks: Math.max(1, Math.round(input.weeks ?? 4)), status: input.status ?? "draft", notes: input.notes ?? "",
      });
    },
    updateProgram: (id: string, patch: Partial<ProgramInput>) => programs.update(id, patch),

    async removeProgram(id: string): Promise<void> {
      for (const s of await sessionsOf(id)) await removeSession(s.id);
      await programs.remove(id);
    },

    async addSession(programId: string, week: number, label: string): Promise<StrengthSessionRow> {
      const same = (await sessionsOf(programId)).filter((s) => s.week === week);
      return sessions.insert({ program_id: programId, week, label: label.trim(), position: (same[same.length - 1]?.position ?? 0) + 1, planned_on: null });
    },
    updateSession: (id: string, patch: Partial<Pick<StrengthSessionRow, "label" | "planned_on" | "week">>) => sessions.update(id, patch),
    removeSession,

    addPrescription,
    updatePrescription: (id: string, patch: PrescriptionPatch) => prescriptions.update(id, patch),
    removePrescription,

    /** Nowa kolejność ćwiczeń sesji: `orderedIds` to id w żądanej kolejności (pominięte idą na koniec). */
    async reorder(sessionId: string, orderedIds: readonly string[]): Promise<void> {
      const rows = await prescriptionsOf(sessionId);
      const rank = (id: string) => (orderedIds.includes(id) ? orderedIds.indexOf(id) : orderedIds.length);
      const sorted = [...rows].sort((a, b) => rank(a.id) - rank(b.id) || a.position - b.position);
      for (const [i, row] of sorted.entries()) if (row.position !== i + 1) await prescriptions.update(row.id, { position: i + 1 });
    },

    /** Dodaje linię akcesoriów („clamshells 3x12 na stronę”) do bloku danego tygodnia; blok powstaje przy pierwszej linii. */
    async addAccessory(programId: string, week: number, line: string): Promise<StrengthPrescriptionRow | null> {
      const parsed = parseAccessoryLine(line);
      if (parsed === null) return null;
      const block = (await sessionsOf(programId)).find((s) => s.week === week && isAccessoryLabel(s.label))
        ?? (await this.addSession(programId, week, ACCESSORY_LABEL));
      return addPrescription(block.id, { exercise: parsed.exercise, sets: parsed.sets, reps_text: parsed.repsText, coach_comment: parsed.note });
    },

    /** Kopia jednego treningu w tym samym tygodniu (bez daty i bez zapisów sportowca); `label` to oznaczenie kopii. */
    async copySession(sessionId: string, label: string): Promise<StrengthSessionRow | null> {
      const source = await sessions.get(sessionId);
      if (!source) return null;
      const copy = await this.addSession(source.program_id, source.week, label);
      for (const p of await prescriptionsOf(source.id)) {
        await addPrescription(copy.id, {
          exercise: p.exercise, catalog_key: p.catalog_key, reps_text: p.reps_text, sets: p.sets, rir: p.rir, tempo: p.tempo,
          rest_text: p.rest_text, load_text: p.load_text, coach_comment: p.coach_comment, video_url: p.video_url, optional: p.optional,
        });
      }
      return copy;
    },

    /** Kopia tygodnia (sesje i ćwiczenia, bez zapisów sportowca) z opcjonalną progresją (+powtórzenia, +kg). */
    async copyWeek(programId: string, fromWeek: number, toWeek: number, progression: ProgressionOptions = {}): Promise<StrengthSessionRow[]> {
      const created: StrengthSessionRow[] = [];
      for (const source of (await sessionsOf(programId)).filter((s) => s.week === fromWeek)) {
        const copy = await this.addSession(programId, toWeek, source.label);
        for (const p of await prescriptionsOf(source.id)) {
          const next = progressPrescription({ repsText: p.reps_text, loadText: p.load_text }, progression);
          await addPrescription(copy.id, {
            exercise: p.exercise, catalog_key: p.catalog_key, reps_text: next.repsText, sets: p.sets, rir: p.rir, tempo: p.tempo,
            rest_text: p.rest_text, load_text: next.loadText, coach_comment: p.coach_comment, video_url: p.video_url, optional: p.optional,
          });
        }
        created.push(copy);
      }
      return created;
    },

    // ----- sportowiec: wykonanie -----
    /** Zapis serii (upsert po numerze i stronie). Pierwszy zapis zakłada dziennik ćwiczenia. Puste pola = „zgodnie z planem”. */
    async logSet(prescriptionId: string, input: SetLogInput): Promise<StrengthSetLogRow> {
      const log = await ensureLog(prescriptionId);
      const side = input.side ?? null;
      const found = (await setLogs.list((s) => s.exercise_log_id === log.id && s.set_no === input.set_no && s.side === side))[0];
      const fields = {
        reps_done: input.reps_done ?? null, distance_m: input.distance_m ?? null, load_kg: input.load_kg ?? null, rir: input.rir ?? null,
        done: input.done ?? true,
      };
      const row = found
        ? await setLogs.update(found.id, fields)
        : await setLogs.insert({ exercise_log_id: log.id, set_no: input.set_no, side, ...fields });
      await exerciseLogs.update(log.id, { logged_at: now().toISOString() });
      return row;
    },
    async unlogSet(prescriptionId: string, setNo: number, side: StrengthSide | null = null): Promise<void> {
      const log = (await exerciseLogs.list((l) => l.prescription_id === prescriptionId))[0];
      if (!log) return;
      for (const s of await setLogs.list((x) => x.exercise_log_id === log.id && x.set_no === setNo && x.side === side)) await setLogs.remove(s.id);
    },
    /** Status ćwiczenia: done / partial / skipped / substituted (zamiennik = tekst). */
    async setExerciseStatus(prescriptionId: string, status: StrengthLogStatus, substitute = ""): Promise<StrengthExerciseLogRow> {
      const log = await ensureLog(prescriptionId);
      return exerciseLogs.update(log.id, { status, substitute: status === "substituted" ? substitute.trim() : "", logged_at: now().toISOString() });
    },
    async setAthleteNote(prescriptionId: string, note: string): Promise<StrengthExerciseLogRow> {
      const log = await ensureLog(prescriptionId);
      return exerciseLogs.update(log.id, { athlete_note: note });
    },
    /** Odpowiedź trenera (w trybie lokalnym samodzielnym zapisuje ją ten sam użytkownik; po migracji — tylko trener z zaproszeniem). */
    async setCoachReply(prescriptionId: string, reply: string): Promise<StrengthExerciseLogRow> {
      const log = await ensureLog(prescriptionId);
      return exerciseLogs.update(log.id, { coach_reply: reply });
    },

    // ----- odczyt dla ekranów -----
    async load(programId: string): Promise<LoadedProgram | null> {
      const program = await programs.get(programId);
      if (!program) return null;
      const allLogs = await exerciseLogs.list();
      const allSets = await setLogs.list();
      const out: LoadedProgram = { program: toProgram(program), sessions: [], accessory: [] };
      for (const s of await sessionsOf(programId)) {
        const items = (await prescriptionsOf(s.id)).map((p) => {
          const log = allLogs.find((l) => l.prescription_id === p.id);
          return { prescription: toPrescription(p), log: log ? toExerciseLog(log, allSets) : null };
        });
        (isAccessoryLabel(s.label) ? out.accessory : out.sessions).push({ session: toSession(s), items });
      }
      return out;
    },

    /** Własna biblioteka ćwiczeń w kolejności dodania. */
    async library(): Promise<LibraryEntry[]> {
      return (await library.list()).map(toLibraryEntry);
    },

    /**
     * Dopisuje wklejoną listę: ta sama nazwa (bez wielkości liter i ogonków) aktualizuje wpis — pusty link ani pusta
     * grupa nie kasują zapisanych.
     */
    async importLibrary(entries: readonly LibraryEntryInput[]): Promise<{ added: number; updated: number }> {
      const existing = new Map((await library.list()).map((r) => [searchForm(r.name), r]));
      let added = 0;
      let updated = 0;
      for (const e of entries) {
        const name = e.name.trim();
        if (name === "") continue;
        const found = existing.get(searchForm(name));
        if (found) {
          const patch = {
            name,
            video_url: e.videoUrl.trim() || found.video_url,
            group_name: e.group.trim() || found.group_name,
            catalog_key: e.catalogKey ?? found.catalog_key,
          };
          if (patch.name !== found.name || patch.video_url !== found.video_url || patch.group_name !== found.group_name || patch.catalog_key !== found.catalog_key) {
            existing.set(searchForm(name), await library.update(found.id, patch));
            updated++;
          }
        } else {
          const row = await library.insert({ owner_id: LOCAL_USER_ID, name, video_url: e.videoUrl.trim(), group_name: e.group.trim(), catalog_key: e.catalogKey });
          existing.set(searchForm(name), row);
          added++;
        }
      }
      return { added, updated };
    },

    async removeLibraryEntry(id: string): Promise<void> {
      await library.remove(id);
    },

    async clearLibrary(): Promise<void> {
      for (const r of await library.list()) await library.remove(r.id);
    },

    /** Historia wszystkich ćwiczeń (do `lastTime` z core: „ostatnio 40 kg × 10”). */
    async history(): Promise<ExerciseHistoryEntry[]> {
      const allSets = await setLogs.list();
      const byId = new Map((await prescriptions.list()).map((p) => [p.id, p]));
      return (await exerciseLogs.list()).flatMap((l) => {
        const p = byId.get(l.prescription_id);
        if (!p) return [];
        const plannedRir = plannedSets(toPrescription(p))[0]?.rir ?? null;
        return [{ exercise: p.exercise.trim(), catalogKey: p.catalog_key, log: toExerciseLog(l, allSets), plannedRir }];
      });
    },
  };
}

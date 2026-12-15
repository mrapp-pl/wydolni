// Zapis zaimportowanego arkusza trenera (ImportDraft z @wydolni/core) jako nowego planu w trybie lokalnym.
// Tekst komórek zostaje bez zmian; komentarze komórek trafiają jako notatka sportowca przy ćwiczeniu.
import type { ImportDraft } from "@wydolni/core";
import type { createStrengthRepo } from "./strength";

export async function saveImportedProgram(
  repo: ReturnType<typeof createStrengthRepo>,
  title: string,
  draft: ImportDraft,
): Promise<string> {
  const program = await repo.createProgram({ title, weeks: Math.max(1, draft.weeks) });
  for (const s of draft.sessions) {
    const session = await repo.addSession(program.id, s.week, s.label);
    for (const e of s.exercises) {
      const row = await repo.addPrescription(session.id, {
        exercise: e.exercise, reps_text: e.repsText, sets: e.sets, rir: e.rir, tempo: e.tempo, rest_text: e.restText,
        load_text: e.loadText, coach_comment: e.coachComment, video_url: e.videoUrl,
      });
      if (e.athleteNote !== "") await repo.setAthleteNote(row.id, e.athleteNote);
    }
  }
  return program.id;
}

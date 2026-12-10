import { useCallback, useMemo, useState } from "react";
import { useFocusEffect } from "expo-router";
import { todayLocal } from "@wydolni/core/calendar";
import { pickSessionId } from "@wydolni/core/strength-athlete";
import type { ExerciseHistoryEntry, StrengthLogStatus, StrengthProgram } from "@wydolni/core/strength";
import { createStrengthRepo, type LoadedProgram, type SetLogInput } from "@wydolni/data/strength";
import { store } from "@/lib/data";

type State = { status: "loading" } | { status: "error" } | { status: "empty" } | { status: "ready"; loaded: LoadedProgram; history: ExerciseHistoryEntry[] };

/** Active program first, then the newest draft; archived ones are not offered. */
function chooseProgram(list: readonly StrengthProgram[]): StrengthProgram | null {
  return list.find((p) => p.status === "active") ?? list.find((p) => p.status === "draft") ?? null;
}

/** Strength day on the phone (local mode): the program, today's session and every write the athlete can do. */
export function useStrengthDay() {
  const repo = useMemo(() => createStrengthRepo(store), []);
  const [state, setState] = useState<State>({ status: "loading" });
  const [sessionId, setSessionId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const program = chooseProgram(await repo.listPrograms());
      if (!program) return setState({ status: "empty" });
      const loaded = await repo.load(program.id);
      if (!loaded) return setState({ status: "empty" });
      setState({ status: "ready", loaded, history: await repo.history() });
      setSessionId((current) => (current && loaded.sessions.some((s) => s.session.id === current) ? current : pickSessionId(loaded.sessions, todayLocal())));
    } catch {
      setState({ status: "error" });
    }
  }, [repo]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  /** Runs a write, then reloads; a failed write shows the error state instead of a silent loss. */
  const write = useCallback(
    async (action: () => Promise<unknown>) => {
      try {
        await action();
        await load();
      } catch {
        setState({ status: "error" });
      }
    },
    [load],
  );

  return {
    state,
    sessionId,
    selectSession: setSessionId,
    reload: () => {
      setState({ status: "loading" });
      void load();
    },
    logSet: (prescriptionId: string, input: SetLogInput) => write(() => repo.logSet(prescriptionId, input)),
    unlogSet: (prescriptionId: string, setNo: number, side: "left" | "right" | null) => write(() => repo.unlogSet(prescriptionId, setNo, side)),
    setStatus: (prescriptionId: string, status: StrengthLogStatus, substitute = "") => write(() => repo.setExerciseStatus(prescriptionId, status, substitute)),
    setNote: (prescriptionId: string, note: string) => write(() => repo.setAthleteNote(prescriptionId, note)),
  };
}

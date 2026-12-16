// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { ExerciseHistoryEntry, StrengthPrescription, StrengthSetLog } from "@wydolni/core";
import { describe, expect, it, vi } from "vitest";
import { ExerciseHistory } from "./ExerciseHistory";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const rx: StrengthPrescription = {
  id: "now", sessionId: "s2", position: 1, exercise: "Hip thrust", catalogKey: null, repsText: "10", sets: 3, rir: "rir1", tempo: "",
  restText: "", loadText: "", coachComment: "", videoUrl: "", optional: false,
};

const past = (at: string, kg: number, rir: number): ExerciseHistoryEntry => {
  const set = (n: number): StrengthSetLog => ({ id: `${at}${n}`, exerciseLogId: at, setNo: n, side: null, repsDone: 10, distanceM: null, loadKg: kg, rir, done: true });
  return {
    exercise: "Hip thrust", catalogKey: null,
    log: { id: at, prescriptionId: `p-${at}`, athleteId: "a", status: "done", substitute: "", athleteNote: "", coachReply: "", loggedAt: at, sets: [set(1), set(2), set(3)] },
  };
};

function render(history: ExerciseHistoryEntry[], usedKg: number | null = null, onUse = vi.fn()) {
  const host = document.createElement("div");
  document.body.append(host);
  act(() => createRoot(host).render(<ExerciseHistory rx={rx} history={history} usedKg={usedKg} onUse={onUse} />));
  return { host, onUse };
}

describe("ExerciseHistory", () => {
  it("shows an empty state without history", () => {
    const { host } = render([]);
    expect(host.textContent).toContain("Brak historii");
    expect(host.querySelector("button")).toBeNull();
  });

  it("lists the values as text and offers the suggested load with one tap", () => {
    const { host, onUse } = render([past("2026-12-01T10:00:00Z", 60, 3), past("2026-12-08T10:00:00Z", 60, 3)]);
    expect(host.querySelector("ul")?.textContent).toContain("01.12: 60 kg × 10");
    expect(host.textContent).toContain("spróbuj 62,5 kg");
    const button = host.querySelector("button");
    expect(button?.textContent).toBe("Użyj 62,5 kg");
    act(() => button?.click());
    expect(onUse).toHaveBeenCalledWith(62.5);
  });

  it("lets the athlete go back to the plan once the suggestion is used", () => {
    const { host, onUse } = render([past("2026-12-08T10:00:00Z", 60, 3)], 62.5);
    const button = host.querySelector("button");
    expect(button?.textContent).toBe("Wróć do planu");
    act(() => button?.click());
    expect(onUse).toHaveBeenCalledWith(null);
  });

  it("shows the estimated max with its change and a help text (#2149)", () => {
    const { host } = render([past("2026-11-03T10:00:00Z", 55, 1), past("2026-12-08T10:00:00Z", 60, 1)]);
    // 10 reps + 1 RIR: 55 kg → 75 kg, 60 kg → 82 kg (Epley, core)
    expect(host.textContent).toContain("Szacowany ciężar maksymalny: 82 kg (+7\u00a0kg w 5\u00a0tyg.)");
    expect(host.textContent).toContain("To nie jest wynik próby maksymalnej");
  });

  it("hides the estimate when reps-to-failure are above 12", () => {
    const { host } = render([past("2026-12-08T10:00:00Z", 60, 3)]);
    expect(host.textContent).not.toContain("Szacowany");
  });
});

describe("ExerciseHistory: done sets per week (#2214)", () => {
  it("shows six weeks, newest last, with every week named for screen readers", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-16T12:00:00Z"));
    try {
      const { host } = render([past("2026-12-08T10:00:00Z", 60, 3), past("2026-12-14T10:00:00Z", 60, 3)]);
      expect(host.textContent).toContain("Serie/tydz.: 0 · 0 · 0 · 0 · 3 · 3");
      const label = [...host.querySelectorAll(".sr-only")].map((n) => n.textContent).find((x) => x?.startsWith("Zrobione serie"));
      expect(label).toBe(
        "Zrobione serie w ostatnich tygodniach, od najstarszego: tydzień od 09.11: 0, tydzień od 16.11: 0, tydzień od 23.11: 0, tydzień od 30.11: 0, tydzień od 07.12: 3, tydzień od 14.12: 3",
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("no done sets in the last six weeks → no row", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-16T12:00:00Z"));
    try {
      const { host } = render([past("2026-09-01T10:00:00Z", 60, 3)]);
      expect(host.textContent).not.toContain("Serie/tydz.");
    } finally {
      vi.useRealTimers();
    }
  });
});

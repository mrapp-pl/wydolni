// @vitest-environment jsdom
import { act, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { StrengthPrescription } from "@wydolni/core/strength";

const TODAY = "2026-12-16";
vi.mock("@/lib/modules", () => ({ useModules: () => ["strength"] }));
vi.mock("@/components/plan/data", () => ({
  useLocalData: <T,>(load: (today: string) => Promise<T>) => {
    const [data, setData] = useState<T | null>(null);
    useEffect(() => {
      void load(TODAY).then(setData);
    }, [load]);
    return { data };
  },
}));

const rx = (id: string, rir: string, sets = 4): StrengthPrescription => ({
  id, sessionId: "s1", position: 0, exercise: id, catalogKey: null, repsText: "5", sets, rir, tempo: "", restText: "", loadText: "", coachComment: "", videoUrl: "", optional: false,
});
let prescriptions: StrengthPrescription[] = [];
vi.mock("./data", () => ({
  strengthRepo: () => ({
    listPrograms: async () => [{ id: "p1", title: "Siła" }],
    load: async () => ({
      program: { id: "p1" },
      sessions: [{ session: { id: "s1", programId: "p1", week: 1, label: "A", position: 0, plannedOn: TODAY }, items: prescriptions.map((p) => ({ prescription: p, log: null })) }],
      accessory: [],
    }),
  }),
}));

import { StrengthTodayCard } from "./StrengthTodayCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function render(readiness: "easy" | "normal" | "rest" | null) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<StrengthTodayCard readiness={readiness} />));
  await act(async () => undefined);
  return host;
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("StrengthTodayCard readiness hint (#2115)", () => {
  it("heavy session today + 'easy' verdict → hint", async () => {
    prescriptions = [rx("Przysiad", "rir1"), rx("RDL", "rir2")];
    const host = await render("easy");
    expect(host.querySelector('[data-testid="strength-readiness-hint"]')?.textContent).toBe("Gorsza gotowość dziś — rozważ RIR +1 albo mniej serii.");
  });

  it("normal verdict, no readiness, or a light session → no hint", async () => {
    prescriptions = [rx("Przysiad", "rir1"), rx("RDL", "rir2")];
    expect((await render("normal")).querySelector('[data-testid="strength-readiness-hint"]')).toBeNull();
    document.body.innerHTML = "";
    expect((await render(null)).querySelector('[data-testid="strength-readiness-hint"]')).toBeNull();
    document.body.innerHTML = "";
    prescriptions = [rx("Przysiad", "rir3"), rx("RDL", "rir3")];
    expect((await render("rest")).querySelector('[data-testid="strength-readiness-hint"]')).toBeNull();
  });
});

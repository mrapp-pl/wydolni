// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CoachAthletesState } from "./coachAccess";

const access = vi.hoisted(() => ({ list: null as unknown as CoachAthletesState }));
vi.mock("./coachAccess", async (orig) => ({
  ...(await orig<typeof import("./coachAccess")>()),
  loadCoachAthletes: async () => access.list,
  coachExecutionSource: async () => ({ listPrograms: async () => [], load: async () => null, reply: async () => true }),
  coachEditorScope: async () => ({ source: {}, athleteId: "a1" }),
}));
vi.mock("./StrengthEditor", () => ({ StrengthEditor: () => <p>EDITOR</p> }));
vi.mock("./StrengthExecution", () => ({ StrengthExecution: ({ editorHref }: { editorHref: string | null }) => <p>EXECUTION {editorHref ?? "no editor"}</p> }));

import { CoachAthleteEditor, CoachAthleteExecution } from "./CoachAthletes";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function render(node: React.ReactNode): Promise<HTMLElement> {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(node));
  await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
  return host;
}

const link = (canEditPlan: boolean): CoachAthletesState => ({ kind: "ok", athletes: [{ linkId: "l1", athleteId: "a1", displayName: "Ola", email: "", canEditPlan }] });

// The coach never touched the module choice: an accepted invite alone must open both screens.
describe("strength of a linked athlete, coach module never switched on", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => { document.body.innerHTML = ""; });

  it("opens the execution with the athlete's name, the way back to them and to the editor", async () => {
    access.list = link(true);
    const host = await render(<CoachAthleteExecution athleteId="a1" />);
    expect(host.textContent).toContain("EXECUTION /app/trener/podopieczni/a1/plan");
    expect(host.querySelector("h2 a")?.textContent).toBe("Ola");
    expect(host.querySelector("h2 a")?.getAttribute("href")).toBe("/app/trener/podopieczni/a1?sekcja=silownia");
  });

  it("opens the editor; a read-only link gets a hint and the way to the execution", async () => {
    access.list = link(true);
    expect((await render(<CoachAthleteEditor athleteId="a1" />)).textContent).toContain("EDITOR");
    access.list = link(false);
    const host = await render(<CoachAthleteEditor athleteId="a1" />);
    expect(host.textContent).not.toContain("EDITOR");
    expect(host.querySelector('a[href="/app/trener/podopieczni/a1/silownia"]')).not.toBeNull();
  });

  it("no link says so; a failed load offers another try instead of claiming there is no access", async () => {
    access.list = { kind: "ok", athletes: [] };
    expect((await render(<CoachAthleteExecution athleteId="a1" />)).textContent).toContain("Brak dostępu");
    access.list = { kind: "error" };
    const host = await render(<CoachAthleteExecution athleteId="a1" />);
    expect(host.textContent).not.toContain("Brak dostępu");
    access.list = link(true);
    await act(async () => { host.querySelector("button")!.click(); await new Promise((r) => setTimeout(r, 20)); });
    expect(host.textContent).toContain("EXECUTION");
  });
});

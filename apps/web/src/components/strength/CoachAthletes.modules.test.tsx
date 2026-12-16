// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const loader = vi.hoisted(() => ({ calls: 0 }));
vi.mock("./coachAccess", async (orig) => ({
  ...(await orig<typeof import("./coachAccess")>()),
  loadCoachAthletes: async () => {
    loader.calls += 1;
    return { kind: "ok", athletes: [] };
  },
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function render(): Promise<HTMLElement> {
  // Fresh modules: the module-choice store is a module-level singleton, so each case starts from its own storage.
  vi.resetModules();
  const { CoachAthletes } = await import("./CoachAthletes");
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<CoachAthletes />));
  await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
  return host;
}

const MODULE_OFF = "Włącz moduł „Prowadzę podopiecznych”";
const LOADING = "Wczytuję";

describe("CoachAthletes and the coach module choice", () => {
  beforeEach(() => { window.localStorage.clear(); loader.calls = 0; });
  afterEach(() => { document.body.innerHTML = ""; });

  it("shows the module-off notice, not an endless loading line, when modules were never chosen", async () => {
    const host = await render();
    expect(host.textContent).toContain(MODULE_OFF);
    expect(host.textContent).not.toContain(LOADING);
    expect(loader.calls).toBe(0);
  });

  it("shows the notice when the coach module is switched off", async () => {
    window.localStorage.setItem("wydolni:modules", JSON.stringify(["running"]));
    const host = await render();
    expect(host.textContent).toContain(MODULE_OFF);
  });

  it("loads the athletes when the coach module is on", async () => {
    window.localStorage.setItem("wydolni:modules", JSON.stringify(["coach"]));
    const host = await render();
    expect(loader.calls).toBe(1);
    expect(host.textContent).not.toContain(MODULE_OFF);
  });
});

// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { localDay } from "@wydolni/core/local-day";
import type { RecoveryMealNote } from "@wydolni/core/recovery-meal";
import { t } from "@wydolni/ui-tokens/i18n";
import { RecoveryNoteLine } from "./RecoveryNoteLine";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const low = { status: "low", carbs: { loggedG: 30, targetG: 70 }, protein: { loggedG: 10, targetG: 21 }, hints: ["carbs", "protein"] } as unknown as RecoveryMealNote;

let root: ReturnType<typeof createRoot> | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

async function mount(day: string) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => root!.render(<RecoveryNoteLine note={low} day={day} />));
  return host;
}

// #2202: a back-filled past day states the facts only — no "consider adding", no "hide for today".
describe("RecoveryNoteLine", () => {
  it("suggests adding only today", async () => {
    const host = await mount(localDay());
    expect(host.textContent).toContain("rozważ dodanie");
    expect(host.textContent).toContain(t("nutrition.recoveryNote.dismiss"));
  });

  it("states facts only on a past day", async () => {
    const host = await mount("2026-01-05");
    expect(host.textContent).not.toContain("rozważ");
    expect(host.textContent).toContain("Orientacyjnie to ok. 70 g i 21 g.");
    expect(host.querySelector("button")!.textContent).toBe(t("nutrition.recoveryNote.dismissPast"));
  });
});

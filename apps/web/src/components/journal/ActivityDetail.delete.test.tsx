// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createActivitiesRepo } from "@wydolni/data/activities";
import { memoryStore } from "@wydolni/data/store";

const session = vi.hoisted(() => ({ status: "disabled" }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("@/lib/account", async (original) => ({ ...(await original<object>()), useAccount: () => session }));
const store = memoryStore();
const repo = createActivitiesRepo(store);
const noShoes = { shoes: [] };
vi.mock("@/lib/data", async (original) => ({ ...(await original<object>()), getStore: () => store }));
vi.mock("./useJournal", async (original) => ({ ...(await original<object>()), useActivitiesRepo: () => repo, useJournalShoes: () => noShoes }));

import { ActivityDetail } from "./ActivityDetail";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** The question shown before a workout is deleted. */
async function question(status: string): Promise<string> {
  session.status = status;
  const run = await repo.addManual({ started_at: "2026-12-01T07:00:00.000Z", local_date: "2026-12-01", distance_m: 5000, duration_s: 1500 });
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<ActivityDetail id={run.id} />));
  await act(async () => new Promise((resolve) => setTimeout(resolve, 50)));
  const button = Array.from(host.querySelectorAll("button")).find((b) => b.textContent === "Usuń trening");
  await act(async () => button!.click());
  return host.querySelector('[role="alertdialog"] p')?.textContent ?? "";
}

describe("ActivityDetail — question before deleting", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("says that the workout can be brought back, and with an account that its comments cannot", async () => {
    expect(await question("disabled")).toBe("Usunąć ten trening? Przez chwilę możesz go przywrócić.");
    expect(await question("signedIn")).toBe("Usunąć ten trening? Przez chwilę możesz go przywrócić, ale komentarze pod nim znikną na stałe.");
  });
});

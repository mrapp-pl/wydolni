// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ActivitiesRepo } from "@wydolni/data/activities";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// a plain function (not vi.fn): spies track rejected promises and report them as unhandled
let loadShoes: () => Promise<unknown> = async () => [];
vi.mock("@/lib/data", () => ({ getStore: () => ({}) }));
vi.mock("@wydolni/data/shoes", () => ({
  loadShoesForJournal: () => loadShoes(),
  suggestShoeId: () => null,
}));

import { ImportCard } from "./ImportCard";

const repo = {} as ActivitiesRepo;

async function pickFile(host: HTMLElement, file: File) {
  const input = host.querySelector('[data-testid="journal-file-input"]') as HTMLInputElement;
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  await act(async () => {
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  // importFile loads the parsers dynamically: poll until the card has finished (alert shown or busy text gone)
  for (let i = 0; i < 100; i++) {
    if (host.querySelector('[role="alert"]')) break;
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
  }
}

async function mount() {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<ImportCard repo={repo} onImported={() => {}} />));
  return host;
}

describe("ImportCard announcements", () => {
  beforeEach(() => {
    loadShoes = async () => [];
  });
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("a file that cannot be parsed is announced once, outside any live region", async () => {
    const host = await mount();
    await pickFile(host, new File(["not an activity"], "broken.gpx"));
    const alerts = host.querySelectorAll('[role="alert"]');
    expect(alerts).toHaveLength(1);
    expect(alerts[0]!.textContent).not.toBe("");
    expect(alerts[0]!.closest("[aria-live]")).toBeNull();
  });

  it("a save failure is announced once, outside any live region", async () => {
    loadShoes = async () => {
      throw new Error("offline");
    };
    const host = await mount();
    await pickFile(host, new File(["x"], "run.gpx"));
    const alerts = host.querySelectorAll('[role="alert"]');
    expect(alerts).toHaveLength(1);
    expect(alerts[0]!.closest("[aria-live]")).toBeNull();
  });

  it("returns focus to the trigger button once the import has finished", async () => {
    const host = await mount();
    const trigger = host.querySelector("button") as HTMLButtonElement;
    await pickFile(host, new File(["not an activity"], "broken.gpx"));
    expect(trigger.disabled).toBe(false);
    expect(document.activeElement).toBe(trigger);
  });

  it("never nests an alert inside a polite region, and the polite region collapses when empty", async () => {
    const host = await mount();
    expect(host.querySelector("[role=alert] [aria-live], [aria-live] [role=alert]")).toBeNull();
    const polite = host.querySelector("[aria-live=polite]") as HTMLElement;
    expect(polite.className).toContain("empty:hidden");
    expect(polite.childElementCount).toBe(0);
  });
});

// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RaceRow } from "@wydolni/data/races";
import type { Athlete } from "./data";

vi.mock("./data", () => ({ repos: () => ({ plan: { replacePlanned: async () => ({ added: 0 }) } }) }));

import { GeneratorPanel } from "./GeneratorPanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const athlete = { level: "B", zones: {} } as unknown as Athlete;
const race = { id: "r1", name: "Maraton", race_date: "2027-04-18", status: "planned", priority: "A", distance_m: 42195 } as unknown as RaceRow;

const peak = (host: HTMLElement) => host.textContent?.match(/Szczyt[^·]*?(\d+[,.]?\d*) km/)?.[0] ?? "";

describe("GeneratorPanel — spokojniejszy plan (#1211)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("zaznaczenie „Spokojniejszy plan” obniża szczyt w podglądzie", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => createRoot(host).render(<GeneratorPanel athlete={athlete} races={[race]} today="2026-12-01" onSaved={() => {}} />));
    await act(async () => [...host.querySelectorAll("button")].find((b) => b.textContent?.includes("Zaplanuj blok"))!.click());
    const input = host.querySelector<HTMLInputElement>("input[inputmode='decimal']")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "40");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const normal = peak(host);
    expect(normal).not.toBe("");
    const box = host.querySelector<HTMLInputElement>("input[type='checkbox']")!;
    expect(host.textContent).toContain("Spokojniejszy plan");
    await act(async () => box.click());
    const calmer = peak(host);
    expect(calmer).not.toBe("");
    expect(calmer).not.toBe(normal);
  });
});

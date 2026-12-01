// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import type { RaceRow } from "@wydolni/data/races";
import { SeasonCard } from "./SeasonCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const race = (id: string, name: string, race_date: string, priority: "A" | "B" | "C") => ({ id, name, race_date, priority }) as unknown as RaceRow;

async function render(races: RaceRow[]) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<SeasonCard races={races} today="2026-12-01" />));
  return host;
}

describe("SeasonCard (#661)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("nic nie pokazuje przy jednym starcie", async () => {
    expect((await render([race("a", "Maraton", "2027-04-18", "A")])).textContent).toBe("");
  });

  it("pokazuje mini-taper przed startem B i regenerację po A", async () => {
    const host = await render([race("a", "Maraton", "2027-04-18", "A"), race("b", "Dycha", "2027-03-14", "B")]);
    expect(host.textContent).toContain("Dycha");
    expect(host.textContent).toContain("70% planowanej objętości");
    expect(host.textContent).toContain("po starcie A potrzeba regeneracji");
  });

  it("ostrzega przed dwoma startami A bliżej niż 8 tygodni", async () => {
    const host = await render([race("a", "Maraton", "2027-04-18", "A"), race("b", "Półmaraton", "2027-05-23", "A")]);
    expect(host.textContent).toContain("mniej niż 8 tygodni");
  });
});

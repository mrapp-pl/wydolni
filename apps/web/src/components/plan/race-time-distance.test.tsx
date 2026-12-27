// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import type { RaceRow } from "@wydolni/data/races";
import { t } from "@wydolni/ui-tokens/i18n";

const races = vi.hoisted(() => ({ setResult: vi.fn(), update: vi.fn(), setDetails: vi.fn(), setPacing: vi.fn() }));
const { setResult } = races;
vi.mock("./data", async (original) => ({ ...(await original<object>()), repos: () => ({ races }) }));

import { parseRaceTime } from "./format";
import { RaceForm, ResultForm } from "./RacesView";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const half = { id: "r1", name: "Półmaraton testowy", race_date: "2026-11-29", distance_m: 21097.5, status: "planned", pacing_plan: null } as unknown as RaceRow;

afterEach(() => {
  document.body.innerHTML = "";
  vi.clearAllMocks();
});

async function form(element = <ResultForm race={half} result={null} onSaved={vi.fn()} />, saveLabel = t("races.result.save")) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(element));
  const type = (label: string, value: string) =>
    act(async () => {
      const id = [...host.querySelectorAll("label")].find((l) => l.textContent?.startsWith(label))!.htmlFor;
      const input = host.querySelector<HTMLInputElement>(`[id="${id}"]`)!;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  const save = () => act(async () => [...host.querySelectorAll("button")].find((b) => b.textContent === saveLabel)!.click());
  return { host, type, save };
}

it("1:45 for a half marathon is saved as 1 h 45 min", async () => {
  const { type, save } = await form();
  await type(t("races.result.time"), "1:45");
  await save();
  expect(setResult).toHaveBeenCalledWith("r1", expect.objectContaining({ officialTimeS: 6300 }));
});

it("a time or a place that cannot be right is refused with a message", async () => {
  const { host, type, save } = await form();
  await type(t("races.result.time"), "25:00");
  await type(t("races.result.place"), "12,5");
  await save();
  expect(host.textContent).toContain(t("races.result.timeError"));
  expect(host.textContent).toContain(t("races.result.placeError"));
  expect(setResult).not.toHaveBeenCalled();
});

it("a target saved wrongly before is repaired by typing it again, and left alone when not touched", async () => {
  const edit = () => form(<RaceForm race={{ ...half, goal_time_s: 105 }} targetS={105} onDone={vi.fn()} onCancel={vi.fn()} />, t("races.form.save"));
  await (await edit()).save();
  expect(races.update.mock.lastCall![1]).not.toHaveProperty("goal_time_s");
  document.body.innerHTML = "";
  const { type, save } = await edit();
  await type(t("races.form.goal"), "1:45:0");
  await type(t("races.form.goal"), "1:45");
  await save();
  expect(races.update).toHaveBeenLastCalledWith("r1", expect.objectContaining({ goal_time_s: 6300 }));
});

it("without a distance the time is only read; a slow mountain race is fine", () => {
  expect(parseRaceTime("1:45", null)).toBe(105);
  expect(parseRaceTime("6:30:00", 30)).toBe(23_400);
  expect(parseRaceTime("abc", 10)).toBeNull();
});

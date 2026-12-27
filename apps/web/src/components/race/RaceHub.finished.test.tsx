// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { addDays, todayLocal } from "@wydolni/core/calendar";
import { memoryStore } from "@wydolni/data";
import { createRacesRepo } from "@wydolni/data/races";
import { t } from "@wydolni/ui-tokens/i18n";

const store = memoryStore();
vi.mock("@/lib/data", () => ({ getStore: () => store }));

import { RaceHub } from "./RaceHub";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const races = createRacesRepo(store);
const today = todayLocal();
let root: ReturnType<typeof createRoot> | null = null;
afterEach(() => {
  act(() => root?.unmount());
  document.body.innerHTML = "";
});

async function show(id: string) {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root!.render(<RaceHub id={id} />));
  await vi.waitFor(async () => {
    await act(async () => undefined);
    expect(host.querySelector("h1")).not.toBeNull();
  });
  return host.textContent ?? "";
}

const preparation = ["races.hub.startTime", "races.fuel.title", "races.day.title"] as const;

describe("race page after the race", () => {
  it("drops the preparation cards once the race has a result", async () => {
    const past = await races.add({ name: "Bieg testowy", raceDate: addDays(today, -7), distanceKm: 10, priority: "B", goalTimeS: 2700 });
    await races.setResult(past.id, { officialTimeS: 2681 });
    const text = await show(past.id);
    expect(text).toContain(t("races.after.title"));
    for (const key of preparation) expect(text).not.toContain(t(key));
  });

  it("keeps them before the race", async () => {
    const next = await races.add({ name: "Bieg testowy", raceDate: addDays(today, 7), distanceKm: 10, priority: "B", goalTimeS: 2700 });
    const text = await show(next.id);
    for (const key of preparation) expect(text).toContain(t(key));
  });

  it("an unknown race has a heading and does not blame the device", async () => {
    const text = await show("nie-ma");
    expect(text).toContain(t("races.hub.notFound"));
    expect(text).not.toContain("urządzeni");
  });
});

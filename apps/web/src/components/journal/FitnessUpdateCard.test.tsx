// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { syntheticSamples } from "@wydolni/core/activity-fixtures";
import type { ZonesRow } from "@wydolni/data/profile";
import { applyFitnessSuggestion, FitnessUpdateCard } from "./FitnessUpdateCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// T10K 5:00/km (10 km w 50:00), czyli obecne tempa z poprzedniego startu
const zones = {
  id: "z1",
  valid_from: "2026-01-01",
  hr_max: 190,
  hr_rest: null,
  lthr: null,
  lt1_hr: null,
  lt2_hr: null,
  lt1_pace_s_per_km: null,
  lt2_pace_s_per_km: null,
  pace_zones: { basis: { kind: "10k", timeSeconds: 3000 }, t10k: 300 },
} as unknown as ZonesRow;

const fast = syntheticSamples([{ durationS: 2400, speed: 5 }], { withDistance: true }); // 5 km w 16:40
const slowish = syntheticSamples([{ durationS: 3000, speed: 3.3 }], { withDistance: true }); // brak istotnej zmiany

const addVersion = vi.fn<(input: unknown) => Promise<ZonesRow>>(async () => zones);
const current = vi.fn<(day: string) => Promise<ZonesRow | null>>(async () => zones);
const profile = { current, addVersion };

async function mount(props: { source?: string; samples?: typeof fast; sport?: string; rpe?: number | null } = {}) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () =>
    createRoot(host).render(
      <FitnessUpdateCard
        activityId="a1"
        source={props.source ?? "file"}
        sport={props.sport ?? "run"}
        rpe={props.rpe ?? null}
        localDate="2026-11-12"
        samples={props.samples ?? fast}
        profile={profile}
      />,
    ),
  );
  return host;
}

const button = (host: HTMLElement, label: string) => [...host.querySelectorAll("button")].find((b) => b.textContent === label)!;

describe("FitnessUpdateCard", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });
  afterEach(() => {
    document.body.innerHTML = "";
    addVersion.mockClear();
    current.mockClear();
  });

  it("shows the card with the reason and does not touch the profile on its own", async () => {
    const host = await mount();
    expect(host.querySelector("h2")?.textContent).toBe("Twoja forma mogła się zmienić");
    expect(host.textContent).toMatch(/\/km/);
    expect(host.textContent).not.toMatch(/\d:60/);
    expect(addVersion).not.toHaveBeenCalled();
  });

  it("never offers slower paces after an easy run, only after an all-out one", async () => {
    const easy = syntheticSamples([{ durationS: 3600, speed: 2.8 }], { withDistance: true }); // 5:57/km
    expect((await mount({ samples: easy, rpe: 3 })).textContent).toBe("");
    expect((await mount({ samples: easy, rpe: 10 })).textContent).toContain("wolniej niż Twoje obecne tempa");
  });

  it("a bike ride never changes running paces", async () => {
    expect((await mount({ sport: "ride" })).textContent).toBe("");
  });

  it("accept saves a new zones version from today and confirms", async () => {
    const host = await mount();
    await act(async () => button(host, "Zaktualizuj moje tempa").click());
    expect(addVersion).toHaveBeenCalledTimes(1);
    const input = addVersion.mock.calls[0]![0] as { hrMax: number; paceZones: { t10k: number; basis: { kind: string } } };
    expect(input.hrMax).toBe(190);
    expect(input.paceZones.basis.kind).toBe("10k");
    expect(input.paceZones.t10k).toBeLessThan(300);
    expect(host.querySelector("[role=status]")?.textContent).toContain("Zapisano");
  });

  it("dismiss hides the card, remembers it for this activity and saves nothing", async () => {
    const host = await mount();
    await act(async () => button(host, "Nie teraz").click());
    expect(host.querySelector("h2")).toBeNull();
    expect(addVersion).not.toHaveBeenCalled();
    document.body.innerHTML = "";
    const again = await mount();
    expect(again.querySelector("h2")).toBeNull();
  });

  it("renders nothing without a suggestion", async () => {
    const host = await mount({ samples: slowish });
    expect(host.querySelector("h2")).toBeNull();
  });

  it("renders nothing for Strava activities and never reads the profile", async () => {
    const host = await mount({ source: "strava" });
    expect(host.querySelector("h2")).toBeNull();
    expect(current).not.toHaveBeenCalled();
  });

  it("renders nothing without a saved profile", async () => {
    current.mockResolvedValueOnce(null);
    const host = await mount();
    expect(host.querySelector("h2")).toBeNull();
  });

  it("applyFitnessSuggestion keeps heart-rate fields and uses lab_test when LT1/LT2 exist", async () => {
    const lab = { ...zones, lt1_hr: 150, lt2_hr: 170 } as ZonesRow;
    await applyFitnessSuggestion(
      profile,
      lab,
      { direction: "faster", currentT10kSPerKm: 300, suggestedT10kSPerKm: 290, changeFraction: -0.033, basis: { effort: {} as never, date: "2026-11-12" }, reason: "" },
      "2026-12-02",
    );
    const input = addVersion.mock.calls[0]![0] as { source: string; lt1Hr: number; validFrom: string };
    expect(input).toMatchObject({ source: "lab_test", lt1Hr: 150, validFrom: "2026-12-02" });
  });
});

// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { syntheticSamples } from "@wydolni/core/activity-fixtures";
import type { ActivityRow, ActivityStreamRow } from "@wydolni/data/activities";
import type { ZonesRow } from "@wydolni/data/profile";
import { StepTestCard } from "./StepTestCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Made-up test: flat heart rate in every step, 3–5 m/s. */
const recording = (hrs: number[]) =>
  syntheticSamples(hrs.flatMap((hr, i) => [{ durationS: 240, speed: 3 + i / 2, hr: [hr, hr] as [number, number] }, { durationS: 60, speed: 0, hr: [hr, hr] as [number, number] }]), { withDistance: true });
const now = recording([130, 140, 150, 160, 170]);
const before = recording([136, 146, 156, 166, 176]);
const row = (id: string, day: string, source = "fit") => ({ id, source, sport: "run", local_date: day, started_at: `${day}T08:00:00.000Z`, distance_m: 4800 }) as ActivityRow;

async function mount({ samples = now, activity = row("now", "2026-11-20"), rows = [] as ActivityRow[], zones = null as Partial<ZonesRow> | null } = {}) {
  const host = document.createElement("div");
  document.body.append(host);
  const repo = { list: async () => rows, getStream: async () => ({ samples: before }) as unknown as ActivityStreamRow };
  await act(async () => createRoot(host).render(<StepTestCard repo={repo} activity={activity} samples={samples} profile={{ current: async () => zones as ZonesRow | null }} />));
  await act(async () => {});
  return host;
}

describe("StepTestCard", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("stays hidden for other runs and for Strava rows", async () => {
    expect((await mount({ samples: syntheticSamples([{ durationS: 1800, speed: 3, hr: [130, 150] }]) })).textContent).toBe("");
    expect((await mount({ activity: row("now", "2026-11-20", "strava") })).textContent).toBe("");
  });

  it("without lactate: heart rate per step, pace at the known LT2, comparison, and no claim of a threshold", async () => {
    const host = await mount({ rows: [row("old", "2026-08-05")], zones: { lt2_hr: 155, lthr: 150 } });
    const text = host.textContent!;
    expect(text).toContain("Rozpoznane stopnie: 5");
    // 155 is halfway between 4 and 4.5 m/s now (4.25 m/s = 3:55); before, 146 at 3.5 and 156 at 4 m/s, so 3.95 m/s (4:13).
    expect(text).toContain("LT2 z profilu: 155");
    expect(text).toContain("Ten test: 3:55 /km");
    expect(text).toContain("5.08.2026: 4:13 /km");
    expect(text).toContain("To nie jest wyznaczone tempo progowe");
    expect(text).toContain("146 (−6)");
    expect(text).not.toContain("Metoda Dmax");
  });

  it("no profile value and no earlier test: says what is missing", async () => {
    const text = (await mount()).textContent!;
    expect(text).toContain("Gdy w Profilu jest LT2 albo LTHR");
    expect(text).toContain("Nie ma jeszcze wcześniejszego testu");
  });

  it("lactate typed in: both named methods; a wrong value gets an error", async () => {
    const host = await mount();
    const inputs = [...host.querySelectorAll<HTMLInputElement>("details input")];
    const type = (i: number, value: string) =>
      act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(inputs[i], value);
        inputs[i]!.dispatchEvent(new Event("input", { bubbles: true }));
      });
    await type(0, "1");
    expect(host.textContent).toContain("co najmniej dwa pomiary");
    for (const [i, v] of ["1", "1,5", "3", "5", "9"].entries()) await type(i, v);
    // 4 mmol/l between 3 (4 m/s) and 5 (4.5 m/s) → 4.25 m/s, 155 bpm
    expect(host.textContent).toContain("Stałe 4 mmol/l3:55 /km, tętno 155");
    expect(host.textContent).toContain("Metoda Dmax");
    await type(4, "99");
    expect(host.textContent).toContain("Wpisz liczbę od 0,3 do 30.");
  });
});

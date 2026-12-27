// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { addDays, todayLocal } from "@wydolni/core/calendar";
import { createCoachZonesRepo } from "@wydolni/data/coach-zones";
import type { WydolniClient } from "@wydolni/data/supabase";
import { seriousViolations } from "@/test/axe";
import { CoachZonesForm } from "./CoachZonesForm";
import { HubZones } from "./HubZones";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ATHLETE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const COACH = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const TODAY = todayLocal();
type Row = Record<string, unknown>;

const version = (id: string, validFrom: string, over: Row = {}): Row => ({
  id, user_id: ATHLETE, created_by: ATHLETE, created_at: `${validFrom}T10:00:00.000Z`, updated_at: `${validFrom}T10:00:00.000Z`, valid_from: validFrom, source: "race",
  hr_max: 186, hr_rest: 48, lthr: null, lt1_hr: null, lt2_hr: null, lt1_pace_s_per_km: null, lt2_pace_s_per_km: null, threshold_power: null, hr_zones: null,
  pace_zones: { basis: { kind: "10k", timeSeconds: 2550 }, t10k: 255 }, note: null, race_result_id: null, ...over,
});

/** The athlete's versions as the coach sees them; an insert is stored like in the database (or refused). */
function fake(rows: Row[]) {
  const state: { rows: Row[]; inserted: Row[]; refuse: boolean } = { rows, inserted: [], refuse: false };
  const client = {
    from: () => {
      let insert: Row | null = null;
      const q = {
        select: () => q, eq: () => q, order: () => q, range: () => q, single: () => q,
        insert: (row: Row) => { insert = row; return q; },
        then: (f: (v: unknown) => unknown) => {
          if (!insert) return Promise.resolve({ data: [...state.rows], error: null }).then(f);
          if (state.refuse) return Promise.resolve({ data: null, error: { code: "42501", message: "rls" } }).then(f);
          state.inserted.push(insert);
          state.rows.push({ ...version(`n${state.inserted.length}`, TODAY), ...insert, created_at: new Date().toISOString() });
          return Promise.resolve({ data: { id: "n" }, error: null }).then(f);
        },
      };
      return q;
    },
  };
  return { state, client: client as unknown as WydolniClient };
}

async function mount(client: WydolniClient) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<HubZones client={client} athleteId={ATHLETE} coachId={COACH} canAdd />));
  await act(async () => undefined);
  return host;
}
const field = (host: HTMLElement, label: string) => {
  const found = [...host.querySelectorAll("label")].find((l) => l.textContent?.startsWith(label));
  return document.getElementById(found!.htmlFor) as HTMLInputElement;
};
async function type(host: HTMLElement, label: string, value: string) {
  const input = field(host, label);
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const save = (host: HTMLElement) => act(async () => [...host.querySelectorAll("button")].find((b) => b.textContent === "Dodaj wersję")!.click());
const alertText = (host: HTMLElement) => [...host.querySelectorAll('[role="alert"]')].map((a) => a.textContent).join(" ");

afterEach(() => {
  document.body.innerHTML = "";
  vi.restoreAllMocks();
});

describe("trener dodaje wyniki badania i strefy", () => {
  it("wartości i granice z raportu trafiają do nowej wersji; wynik bazowy sportowca nie jest wysyłany", async () => {
    const { client, state } = fake([version("v1", addDays(TODAY, -60))]);
    const host = await mount(client);
    expect(field(host, "HRmax").value).toBe("186");
    for (const [label, value] of [["HRmax", "188"], ["LT1", "152"], ["LT2", "172"], ["Tempo na LT2", "3:50"], ["Obowiązuje od", addDays(TODAY, -5)]] as const) await type(host, label, value);
    const limits = ["110", "140", "152", "165", "176", "190"];
    for (const [i, label] of ["Strefa 1 od", "Strefa 1 do", "Strefa 2 do", "Strefa 3 do", "Strefa 4 do", "Strefa 5 do"].entries()) await type(host, label, limits[i]!);
    await save(host);
    expect(state.inserted).toHaveLength(1);
    const sent = state.inserted[0]!;
    expect(sent).toMatchObject({ user_id: ATHLETE, created_by: COACH, valid_from: addDays(TODAY, -5), source: "lab_test", hr_max: 188, lt1_hr: 152, lt2_hr: 172, lt2_pace_s_per_km: 230 });
    expect(sent.hr_zones).toMatchObject({ source: "lab", report: limits.map(Number) });
    expect(Object.keys(sent)).not.toContain("pace_zones");
    expect(host.querySelector('[role="status"]')?.textContent).toContain("Dodano nową wersję.");
    expect(host.textContent).toContain("strefy 110/140/152/165/176/190");
    expect(host.textContent).toContain("od trenera");
  });

  it("sportowiec zapisał coś w międzyczasie: nic nie nadpisuje, wpisane wartości zostają, drugi zapis przechodzi", async () => {
    const { client, state } = fake([version("v1", addDays(TODAY, -60))]);
    const host = await mount(client);
    await type(host, "HRmax", "189");
    state.rows.push(version("v2", addDays(TODAY, -1), { hr_max: 187 }));
    await save(host);
    expect(state.inserted).toEqual([]);
    expect(alertText(host)).toContain("Strefy sportowca zmieniły się");
    expect(field(host, "HRmax").value).toBe("189");
    await save(host);
    expect(state.inserted[0]).toMatchObject({ hr_max: 189 });
  });

  it("bez żadnej zmiany nie powstaje druga taka sama wersja; te same wyniki z inną datą badania już tak", async () => {
    const { client, state } = fake([version("v1", addDays(TODAY, -60))]);
    const host = await mount(client);
    await save(host);
    expect(state.inserted).toEqual([]);
    expect(alertText(host)).toContain("Nic się nie zmieniło");
    await type(host, "HRmax", "187");
    await type(host, "HRmax", "186");
    await save(host);
    expect(state.inserted).toEqual([]);
    await type(host, "Obowiązuje od", addDays(TODAY, -3));
    await save(host);
    expect(state.inserted[0]).toMatchObject({ valid_from: addDays(TODAY, -3), hr_max: 186 });
  });

  it("błędne pole, data z przyszłości, brak wyników i cofnięta zgoda: komunikat zamiast zapisu", async () => {
    const { client, state } = fake([]);
    const host = await mount(client);
    expect(host.textContent).toContain("sportowiec nie wpisał wyniku bazowego");
    expect(host.textContent).not.toContain("Wpisz wynik bazowy");
    await save(host);
    expect(alertText(host)).toContain("Wpisz co najmniej jeden wynik.");
    await type(host, "HRmax", "300");
    await save(host);
    expect(alertText(host)).toContain("Popraw zaznaczone pola.");
    await type(host, "HRmax", "188");
    await type(host, "Obowiązuje od", addDays(TODAY, 1));
    await save(host);
    expect(alertText(host)).toContain("Data badania nie może być z przyszłości");
    await type(host, "Obowiązuje od", TODAY);
    state.refuse = true;
    await save(host);
    expect(alertText(host)).toContain("Nie masz już zgody na wpisywanie stref.");
    expect(state.inserted).toEqual([]);
  });

  it("formularz bez poważnych naruszeń dostępności", async () => {
    const repo = createCoachZonesRepo(fake([]).client, ATHLETE, COACH);
    expect(await seriousViolations(<CoachZonesForm repo={repo} current={null} onSaved={() => undefined} onChanged={() => undefined} />)).toEqual([]);
  });
});

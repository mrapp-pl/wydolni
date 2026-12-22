// @vitest-environment jsdom
import { act, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LOCAL_USER_ID } from "@wydolni/data";
import { createProfileRepo, type ZonesRow } from "@wydolni/data/profile";
import type { WydolniClient } from "@wydolni/data/supabase";
import { memoryStore } from "@wydolni/data/store";
import { HubZones } from "@/components/coach/HubZones";
import { ZoneHistory } from "./ZoneHistory";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };

const COACH = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const ATHLETE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

async function mount(element: ReactElement) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(element));
  await act(async () => undefined);
  return host;
}
const button = (host: HTMLElement, text: string) => [...host.querySelectorAll("button")].find((b) => b.textContent === text);

async function versions(): Promise<{ history: ZonesRow[]; byCoach: ZonesRow }> {
  const repo = createProfileRepo(memoryStore(), { now: () => new Date("2026-12-14T23:30:00.000Z") });
  await repo.addVersion({ validFrom: "2026-10-01", source: "manual", hrMax: 186, paceZones: { basis: null, t10k: null } });
  const row = await repo.addVersion({ validFrom: "2026-12-10", source: "lab_test", hrMax: 188, lt1Hr: 152, lt2Hr: 172, lt2PaceSecPerKm: 230, paceZones: { basis: null, t10k: null } });
  const byCoach = await repo.zones.update(row.id, { created_by: COACH });
  return { history: await repo.history(), byCoach };
}

afterEach(() => {
  document.body.innerHTML = "";
});

describe("ZoneHistory", () => {
  it("wersja od trenera ma etykietę i dzień dodania (czas polski); własna — nie i nie ma przycisku usuwania", async () => {
    const { history, byCoach } = await versions();
    const host = await mount(<ZoneHistory history={history} current={byCoach} onRemove={async () => undefined} />);
    const [coachItem, ownItem] = [...host.querySelectorAll("li")];
    expect(coachItem?.textContent).toContain("od trenera");
    expect(coachItem?.textContent).toContain("Dodano 15 grudnia 2026");
    expect(coachItem?.textContent).toContain("LT1/LT2 152/172 · tempo na LT2 3:50/km");
    expect(ownItem?.textContent).not.toContain("od trenera");
    expect(host.querySelectorAll('button[aria-label^="Usuń wersję"]')).toHaveLength(1);
  });

  it("usunięcie dopiero po potwierdzeniu; błąd zostawia listę i mówi o tym", async () => {
    const { history, byCoach } = await versions();
    const onRemove = vi.fn<(id: string) => Promise<void>>().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("x"));
    const host = await mount(<ZoneHistory history={history} current={byCoach} onRemove={onRemove} />);
    const open = () => act(async () => host.querySelector<HTMLButtonElement>('button[aria-label^="Usuń wersję"]')!.click());
    const confirm = () => act(async () => [...host.querySelectorAll<HTMLButtonElement>("dialog button")].at(-1)!.click());
    await open();
    expect(host.querySelector("dialog")?.textContent).toContain("Usunąć wersję od trenera z 10 grudnia 2026?");
    expect(onRemove).not.toHaveBeenCalled();
    await confirm();
    expect(onRemove).toHaveBeenCalledWith(byCoach.id);
    expect(host.querySelector('[role="status"]')?.textContent).toBe("Usunięto wersję od trenera.");
    await open();
    await confirm();
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Nie udało się usunąć wersji.");
  });
});

describe("HubZones", () => {
  /** Rows as the database returns them to the coach (real ids, not the local one). */
  const client = (rows: ZonesRow[]) => {
    const q = { select: () => q, eq: () => q, order: () => q, range: () => q, then: (f: (v: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(f) };
    return { from: () => q } as unknown as WydolniClient;
  };

  it("pokazuje obowiązujące strefy i historię, bez edycji i usuwania wersji", async () => {
    const { history } = await versions();
    const rows = history.map((r) => ({ ...r, user_id: ATHLETE, created_by: r.created_by === LOCAL_USER_ID ? ATHLETE : r.created_by }));
    const host = await mount(<HubZones client={client(rows)} athleteId={ATHLETE} coachId={COACH} canAdd={false} />);
    expect(host.textContent).toContain("Obowiązują od 10 grudnia 2026");
    expect(host.querySelector("table")).not.toBeNull();
    expect(host.textContent).toContain("Masz podgląd stref.");
    expect([...host.querySelectorAll("li")].map((li) => li.textContent?.includes("od trenera"))).toEqual([true, false]);
    expect(button(host, "Usuń")).toBeUndefined();
  });

  it("sportowiec bez zapisanych stref: komunikat zamiast tabeli", async () => {
    const host = await mount(<HubZones client={client([])} athleteId={ATHLETE} coachId={COACH} canAdd />);
    expect(host.textContent).toContain("Sportowiec nie ma jeszcze zapisanych stref.");
    expect(host.textContent).not.toContain("Masz podgląd stref.");
  });
});

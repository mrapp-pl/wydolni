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
  shoeChoices: () => [],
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

describe("ImportCard — effort rating from the watch", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
  });

  it.each([
    [7, "Dodano: Podbiegi. Ocena wysiłku z zegarka: 7/10."],
    [null, "Dodano: Podbiegi."],
  ])("rating %s", async (rpe, message) => {
    const fitHeader = new Uint8Array(16);
    fitHeader.set([0x2e, 0x46, 0x49, 0x54], 8); // ".FIT"
    const parsed = { format: "fit", sport: "ride", title: "Podbiegi", rpe, startedAt: "2026-12-01T07:00:00Z", samples: [], laps: [], device: { distanceM: 5000 } };
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify(parsed), { status: 200 }));
    const rowRepo = {
      importActivity: async (data: { title: string | null; rpe: number | null }) => ({ status: "added", activity: { id: "f1", sport: "ride", local_date: "2026-12-01", distance_m: 5000, title: data.title, rpe: data.rpe } }),
      list: async () => [],
      unfinishedImports: async () => [],
    } as unknown as ActivitiesRepo;
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => createRoot(host).render(<ImportCard repo={rowRepo} onImported={() => {}} />));
    const input = host.querySelector('[data-testid="journal-file-input"]') as HTMLInputElement;
    Object.defineProperty(input, "files", { value: [new File([fitHeader], "a.fit")], configurable: true });
    await act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    for (let i = 0; i < 100 && !host.textContent?.includes("Dodano:"); i++) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
      });
    }
    expect(host.textContent).toContain(message);
    expect(host.textContent?.includes("z zegarka:")).toBe(rpe !== null);
  });
});

describe("ImportCard batch import", () => {
  beforeEach(() => {
    loadShoes = async () => [];
  });
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("summarises several files, skips duplicates, lists unreadable ones and undoes the batch", async () => {
    const removed: string[] = [];
    let n = 0;
    const batchRepo = {
      list: async () => [],
      unfinishedImports: async () => [],
      addImported: async () => {
        n++;
        return { activity: { id: `a${n}` }, stream: {} };
      },
      removeMany: async (ids: string[]) => void removed.push(...ids),
    } as unknown as ActivitiesRepo;
    const gpx = (time: string) =>
      `<gpx version="1.1"><trk><trkseg><trkpt lat="52.0" lon="21.0"><time>${time}</time></trkpt><trkpt lat="52.001" lon="21.0"><time>2026-12-01T08:05:00Z</time></trkpt></trkseg></trk></gpx>`;
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => createRoot(host).render(<ImportCard repo={batchRepo} onImported={() => {}} />));
    const input = host.querySelector('[data-testid="journal-file-input"]') as HTMLInputElement;
    const files = [new File([gpx("2026-12-01T08:00:00Z")], "a.gpx"), new File([gpx("2026-12-01T08:00:00Z")], "b.gpx"), new File(["nope"], "c.gpx")];
    Object.defineProperty(input, "files", { value: files, configurable: true });
    await act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    for (let i = 0; i < 40 && !host.textContent?.includes("Zaimportowano:"); i++) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
      });
    }
    expect(host.textContent).toContain("Zaimportowano: 1 · duplikaty: 1 · nie do odczytu: 1");
    expect(host.textContent).toContain("c.gpx");
    const undo = Array.from(host.querySelectorAll("button")).find((b) => b.textContent === "Cofnij import") as HTMLButtonElement;
    await act(async () => undo.click());
    expect(removed).toEqual(["a1"]);
    expect(host.textContent).toContain("Cofnięto import");
  });

  it("undoing an import that only filled blanks leaves what the user has changed since", async () => {
    const row = (id: string, day: string) => ({ id, source: "gpx", started_at: `2026-12-${day}T08:00:00.000Z`, distance_m: 0, title: null as string | null, rpe: null });
    const rows = [row("kept", "01"), row("changed", "02")];
    const batchRepo = {
      list: async () => rows,
      unfinishedImports: async () => [],
      update: async (id: string, patch: object) => void Object.assign(rows.find((r) => r.id === id)!, patch),
      removeMany: async () => {},
    } as unknown as ActivitiesRepo;
    const gpx = (day: string) =>
      `<?xml version="1.0"?><gpx version="1.1"><trk><name>Z pliku</name><trkseg><trkpt lat="52.0" lon="21.0"><time>2026-12-${day}T08:00:00Z</time></trkpt><trkpt lat="52.0" lon="21.0"><time>2026-12-${day}T08:01:00Z</time></trkpt></trkseg></trk></gpx>`;
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => createRoot(host).render(<ImportCard repo={batchRepo} onImported={() => {}} />));
    const input = host.querySelector('[data-testid="journal-file-input"]') as HTMLInputElement;
    Object.defineProperty(input, "files", { value: [new File([gpx("01")], "a.gpx"), new File([gpx("02")], "b.gpx")], configurable: true });
    await act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    for (let i = 0; i < 40 && !host.textContent?.includes("Zaimportowano:"); i++) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
      });
    }
    expect(host.textContent).toContain("Zaimportowano: 0 · duplikaty: 2");
    expect(host.textContent).toContain("Duplikaty to treningi, które już są w dzienniku");
    expect(rows.map((r) => r.title)).toEqual(["Z pliku", "Z pliku"]);
    rows[1]!.title = "Moja nazwa";
    const undo = Array.from(host.querySelectorAll("button")).find((b) => b.textContent === "Cofnij import") as HTMLButtonElement;
    await act(async () => undo.click());
    expect(rows.map((r) => r.title)).toEqual([null, "Moja nazwa"]);
    expect(host.textContent).toContain("Cofnięto import");
  });

  it("waits for the server limit with a countdown instead of failing FIT files", async () => {
    const fitHeader = new Uint8Array(16);
    fitHeader.set([0x2e, 0x46, 0x49, 0x54], 8); // ".FIT"
    let calls = 0;
    const parsed = {
      format: "fit",
      sport: "run",
      title: null,
      startedAt: "2026-12-01T07:00:00Z",
      samples: [],
      laps: [],
      device: { distanceM: 5000 },
    };
    vi.stubGlobal("fetch", async () => {
      calls++;
      return calls === 1
        ? new Response(JSON.stringify({ error: "RATE_LIMITED" }), { status: 429, headers: { "Retry-After": "1" } })
        : new Response(JSON.stringify(parsed), { status: 200 });
    });
    const batchRepo = {
      list: async () => [],
      unfinishedImports: async () => [],
      addImported: async () => ({ activity: { id: "f1" }, stream: {} }),
    } as unknown as ActivitiesRepo;
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => createRoot(host).render(<ImportCard repo={batchRepo} onImported={() => {}} />));
    const input = host.querySelector('[data-testid="journal-file-input"]') as HTMLInputElement;
    Object.defineProperty(input, "files", { value: [new File([fitHeader], "a.fit"), new File([fitHeader], "b.fit")], configurable: true });
    await act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    let sawWaiting = false;
    let sawStop = false;
    for (let i = 0; i < 80 && !host.textContent?.includes("Zaimportowano:"); i++) {
      sawWaiting ||= host.textContent?.includes("Czekam na limit serwera… (wznowienie za 1 s)") ?? false;
      sawStop ||= Array.from(host.querySelectorAll("button")).some((b) => b.textContent === "Zatrzymaj import");
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
      });
    }
    vi.unstubAllGlobals();
    expect(sawWaiting).toBe(true);
    expect(sawStop).toBe(true);
    // the second file has the same start and distance: a duplicate, not an error
    expect(host.textContent).toContain("Zaimportowano: 1 · duplikaty: 1 · nie do odczytu: 0");
  });
});

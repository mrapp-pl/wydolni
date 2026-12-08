// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PlanDayRow } from "@wydolni/data/plan";

const download = vi.fn<(blob: Blob, name: string) => void>();
vi.mock("../../lib/download", () => ({ downloadBlob: (b: Blob, n: string) => download(b, n) }));

import { WeekIcsExport } from "./WeekIcsExport";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function row(day: string, extra: Partial<PlanDayRow> = {}): PlanDayRow {
  return { id: `id-${day}`, day, title: "Easy run", status: "planned", race_id: null, catalog_unit_id: null, description: null, ...extra } as unknown as PlanDayRow;
}

async function mount(rows: PlanDayRow[]) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<WeekIcsExport rows={rows} from="2026-12-07" to="2026-12-13" />));
  return host;
}

const readBlob = (blob: Blob) =>
  new Promise<string>((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.readAsText(blob);
  });

describe("WeekIcsExport", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    download.mockReset();
  });

  it("downloads one event per planned, non-skipped day of the week", async () => {
    const host = await mount([row("2026-12-07"), row("2026-12-09", { status: "skipped" }), row("2026-12-11"), row("2026-12-20")]);
    await act(async () => host.querySelector("button")!.click());
    expect(download).toHaveBeenCalledTimes(1);
    const [blob, name] = download.mock.calls[0]!;
    expect(name).toBe("wydolni-plan-2026-12-07.ics");
    const text = await readBlob(blob);
    expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  });

  it("shows a note and downloads nothing for an empty week", async () => {
    const host = await mount([row("2026-12-20")]);
    await act(async () => host.querySelector("button")!.click());
    expect(download).not.toHaveBeenCalled();
    expect(host.querySelector("[role=status]")?.textContent).toContain("nie ma zaplanowanych");
  });
});

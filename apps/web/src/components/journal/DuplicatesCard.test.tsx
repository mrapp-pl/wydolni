// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import type { ActivityRow } from "@wydolni/data/activities";
import { DuplicatesCard } from "./DuplicatesCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const row = (id: string, startedAt: string, distanceM: number) =>
  ({ id, started_at: startedAt, local_date: startedAt.slice(0, 10), distance_m: distanceM, duration_s: 3000, sport: "run", title: null, name: null }) as unknown as ActivityRow;

async function mount(rows: ActivityRow[], remove = vi.fn(async () => {})) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const onChanged = vi.fn();
  await act(async () => {
    createRoot(host).render(<DuplicatesCard repo={{ remove }} rows={rows} onChanged={onChanged} />);
  });
  return { host, remove, onChanged };
}

describe("DuplicatesCard", () => {
  it("renders nothing for a morning and an evening run", async () => {
    const { host } = await mount([row("a", "2026-12-01T06:00:00Z", 10000), row("b", "2026-12-01T17:00:00Z", 10000)]);
    expect(host.textContent).toBe("");
  });

  it("removes nothing by default and only the other run after an explicit choice", async () => {
    const { host, remove, onChanged } = await mount([row("a", "2026-12-01T06:00:00Z", 10000), row("b", "2026-12-01T06:02:00Z", 10050)]);
    expect(host.textContent).toContain("Możliwe duplikaty");
    expect(remove).not.toHaveBeenCalled();
    const keepFirst = host.querySelectorAll("button")[0] as HTMLButtonElement;
    await act(async () => keepFirst.click());
    expect(remove).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith("b");
    expect(onChanged).toHaveBeenCalled();
  });

  it("keeping both removes nothing and hides the pair", async () => {
    const { host, remove } = await mount([row("c", "2026-12-02T06:00:00Z", 8000), row("d", "2026-12-02T06:01:00Z", 8010)]);
    const buttons = host.querySelectorAll("button");
    await act(async () => (buttons[buttons.length - 1] as HTMLButtonElement).click());
    expect(remove).not.toHaveBeenCalled();
    expect(host.textContent).toBe("");
  });
});

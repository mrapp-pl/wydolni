// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { todayLocal } from "@wydolni/core/calendar";
import { createActivitiesRepo } from "@wydolni/data/activities";
import { t } from "@wydolni/ui-tokens/i18n";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

import { getStore } from "@/lib/data";
import { ActivityDetail } from "./ActivityDetail";
import { ManualForm } from "./ManualForm";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 40)); });
const field = (host: HTMLElement, label: string) => {
  const el = [...host.querySelectorAll("label")].find((l) => l.textContent?.startsWith(label));
  return el ? (document.getElementById(el.htmlFor) as HTMLInputElement | HTMLSelectElement) : null;
};
async function type(el: HTMLInputElement | HTMLSelectElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!.call(el, value);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }));
  });
}

let root: ReturnType<typeof createRoot> | null = null;
async function mount(node: React.ReactElement) {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root!.render(node));
  await settle();
  return host;
}
beforeEach(() => window.localStorage.clear());
afterEach(() => {
  act(() => root?.unmount());
  vi.useRealTimers();
  document.body.innerHTML = "";
});

describe("running unit and shoes belong to training on foot", () => {
  it("the manual form offers the running unit for a run and not for a ride", async () => {
    const host = await mount(<ManualForm repo={createActivitiesRepo(getStore())} onSaved={() => undefined} onCancel={() => undefined} />);
    await act(async () => host.querySelector<HTMLButtonElement>('[aria-controls="manual-more"]')!.click());
    expect(field(host, t("journal.manual.unitLabel"))).not.toBeNull();
    await type(field(host, t("journal.manual.sport"))!, "ride");
    expect(field(host, t("journal.manual.unitLabel"))).toBeNull();
  });

  it("the page of a ride has no running unit, the page of a run has", async () => {
    const repo = createActivitiesRepo(getStore());
    const base = { started_at: "2026-12-08T08:00:00Z", local_date: "2026-12-08", duration_s: 3600, distance_m: 12_000 };
    const ride = await repo.addManual({ ...base, sport: "ride" });
    const run = await repo.addManual({ ...base, local_date: "2026-12-09", started_at: "2026-12-09T08:00:00Z", sport: "run" });
    expect(field(await mount(<ActivityDetail id={ride.id} />), t("journal.detail.unit"))).toBeNull();
    act(() => root?.unmount());
    expect(field(await mount(<ActivityDetail id={run.id} />), t("journal.detail.unit"))).not.toBeNull();
  });
});

it("a start later today gets a hint, and the training is still saved", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-23T10:00:00+01:00") });
  const repo = createActivitiesRepo(getStore());
  const host = await mount(<ManualForm repo={repo} onSaved={() => undefined} onCancel={() => undefined} />);
  await type(field(host, t("journal.manual.date"))!, todayLocal());
  await type(field(host, t("journal.manual.time"))!, "18:00");
  expect(host.textContent).toContain(t("journal.manual.futureTime"));
  await type(field(host, t("journal.manual.duration"))!, "45");
  await act(async () => host.querySelector("form")!.requestSubmit());
  await settle();
  expect(await repo.list()).toHaveLength(1);
});

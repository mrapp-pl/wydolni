// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { todayLocal } from "@wydolni/core/calendar";
import { t } from "@wydolni/ui-tokens/i18n";
import { WeekStrip } from "./WeekStrip";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  window.localStorage.clear();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

const tablesRead = (read: { mock: { calls: string[][] } }) => [...new Set(read.mock.calls.map(([key]) => /^wydolni:v1:(.+)$/.exec(key ?? "")?.[1]).filter(Boolean))].sort();

describe("WeekStrip loading", () => {
  it("shows the rows a screen already has without reading plan or runs again", async () => {
    const read = vi.spyOn(Storage.prototype, "getItem");
    await act(async () => root.render(<WeekStrip rows={{ days: [], executed: [{ date: todayLocal(), distanceKm: 8 }] }} />));
    expect(host.querySelectorAll("li")).toHaveLength(7);
    expect(host.textContent).toContain("✓");
    expect(tablesRead(read)).toEqual(["consents"]);
  });

  it("on its own reads only plan and runs, and holds its place until they arrive", async () => {
    const read = vi.spyOn(Storage.prototype, "getItem");
    act(() => root.render(<WeekStrip />));
    expect(host.textContent).toBe(t("dashboard.week.stripTitle"));
    await act(async () => undefined);
    expect(tablesRead(read)).toEqual(["activities", "consents", "plan_days"]);
    expect(host.textContent).toBe(""); // an empty week shows nothing
  });
});

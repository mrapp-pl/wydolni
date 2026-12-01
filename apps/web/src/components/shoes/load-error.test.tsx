// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const list = vi.fn();
const activities = vi.fn();
vi.mock("@wydolni/data/shoes", async (orig) => ({
  ...(await orig<typeof import("@wydolni/data/shoes")>()),
  createShoesRepo: () => ({ list, activities }),
}));
vi.mock("@/lib/data", () => ({ getStore: () => ({}) }));

import { ShoesScreen } from "./ShoesScreen";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("Shoes screen — read error (#1236)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.clearAllMocks();
  });

  it("shows an alert with a retry button and reloads on click", async () => {
    list.mockRejectedValueOnce(new Error("boom"));
    activities.mockResolvedValue([]);
    list.mockResolvedValue([]);
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => createRoot(host).render(<ShoesScreen />));
    expect(host.querySelector('[role="alert"]')).not.toBeNull();
    const retry = host.querySelector<HTMLButtonElement>("button")!;
    await act(async () => retry.click());
    expect(list).toHaveBeenCalledTimes(2);
    expect(host.querySelector('[role="alert"]')).toBeNull();
  });
});

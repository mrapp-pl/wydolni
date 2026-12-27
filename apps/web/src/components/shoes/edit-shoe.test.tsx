// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";

const list = vi.fn();
const activities = vi.fn();
const update = vi.fn();
const retire = vi.fn();
vi.mock("@wydolni/data/shoes", async (orig) => ({
  ...(await orig<typeof import("@wydolni/data/shoes")>()),
  createShoesRepo: () => ({ list, activities, update, retire }),
}));
vi.mock("@/lib/data", () => ({ getStore: () => ({}) }));

import { ShoesScreen } from "./ShoesScreen";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const shoe = {
  id: "s1", brand: "Marka", model: "Model", nickname: null, role: "daily", status: "active", purchased_on: null, notes: null,
  initial_distance_m: 123_456, limit_distance_m: 700_400, created_at: "2026-12-01T10:00:00Z", updated_at: null,
};

/** Opens the edit form; `journal` null = the journal cannot be read, then the form can add kilometres. */
async function openForm(journal: [] | null) {
  list.mockResolvedValue([shoe]);
  activities.mockResolvedValue(journal);
  update.mockResolvedValue(shoe);
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<ShoesScreen />));
  const edit = [...host.querySelectorAll("button")].find((b) => b.textContent?.trim() === t("shoes.edit"));
  await act(async () => edit!.click());
  const form = host.querySelector<HTMLFormElement>(`form[aria-label="${t("shoes.editTitle")}"]`)!;
  const type = (label: string, value: string) => {
    const id = [...form.querySelectorAll("label")].find((l) => l.textContent?.startsWith(label))!.htmlFor;
    const input = form.querySelector<HTMLInputElement>(`[id="${id}"]`)!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  };
  const save = () => act(async () => void form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
  return { type, save };
}

describe("Edit shoe: rounded fields do not change the stored distance", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.clearAllMocks();
  });

  it("saving without a change keeps the exact start distance and limit", async () => {
    const { save } = await openForm([]);
    await save();
    expect(update).toHaveBeenCalledWith("s1", { initial_distance_m: 123_456, limit_distance_m: 700_400 });
  });

  it("a typed value is saved as typed, the other field stays exact", async () => {
    const { type, save } = await openForm([]);
    await type(t("shoes.add.initialKm"), "120");
    await save();
    expect(update).toHaveBeenCalledWith("s1", { initial_distance_m: 120_000, limit_distance_m: 700_400 });
  });

  it("added kilometres are added to the exact distance", async () => {
    const { type, save } = await openForm(null);
    await type(t("shoes.addKm"), "5");
    await save();
    expect(update).toHaveBeenCalledWith("s1", { initial_distance_m: 128_456, limit_distance_m: 700_400 });
  });
});

describe("Shoes: a change that was not saved", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.clearAllMocks();
  });

  it("retiring a pair without a connection says so; trying again clears the message", async () => {
    list.mockResolvedValue([shoe]);
    activities.mockResolvedValue([]);
    retire.mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValueOnce(undefined);
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => createRoot(host).render(<ShoesScreen />));
    const press = () => act(async () => [...host.querySelectorAll("button")].find((b) => b.textContent?.trim() === t("shoes.retire"))!.click());
    await press();
    expect(host.querySelector("[role=alert]")?.textContent).toContain(t("common.saveError"));
    await press();
    expect(host.querySelector("[role=alert]")).toBeNull();
    expect(retire).toHaveBeenCalledTimes(2);
  });
});

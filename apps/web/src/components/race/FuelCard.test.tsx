// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";

const remove = vi.fn();
vi.mock("@wydolni/data/fuel", async (orig) => ({
  ...(await orig<typeof import("@wydolni/data/fuel")>()),
  createFuelRepo: () => ({ remove }),
}));
vi.mock("@/lib/data", () => ({ getStore: () => ({}) }));

import type { FuelProductRow } from "@wydolni/data/fuel";
import { OwnProducts } from "./FuelCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const row = (id: string, name: string) => ({ id, name, kind: "gel", carbs_g: 25, sodium_mg: 0, caffeine_mg: 0 }) as unknown as FuelProductRow;
const products = [row("a", "Żel A"), row("b", "Żel B")];

async function setup(onChanged = vi.fn()) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<OwnProducts products={products} onChanged={onChanged} />));
  const removeButton = (name: string) => host.querySelector<HTMLButtonElement>(`button[aria-label="${t("races.fuel.own.removeNamed", { name })}"]`)!;
  return { host, onChanged, removeButton };
}

describe("FuelCard own products — removal (#284)", () => {
  beforeAll(() => {
    HTMLDialogElement.prototype.showModal ||= function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
    HTMLDialogElement.prototype.close ||= function (this: HTMLDialogElement) { this.removeAttribute("open"); };
  });
  afterEach(() => {
    document.body.innerHTML = "";
    vi.clearAllMocks();
  });

  it("gives each remove button a unique name with the product name", async () => {
    const { host } = await setup();
    const labels = [...host.querySelectorAll("ul button")].map((b) => b.getAttribute("aria-label"));
    expect(labels).toEqual([t("races.fuel.own.removeNamed", { name: "Żel A" }), t("races.fuel.own.removeNamed", { name: "Żel B" })]);
  });

  it("asks first: cancel removes nothing", async () => {
    const { host, onChanged, removeButton } = await setup();
    await act(async () => removeButton("Żel A").click());
    const dialog = host.querySelector("dialog")!;
    expect(dialog.hasAttribute("open")).toBe(true);
    expect(dialog.textContent).toContain("Żel A");
    expect(remove).not.toHaveBeenCalled();
    const cancel = [...dialog.querySelectorAll("button")].find((b) => b.textContent === t("common.cancel"))!;
    await act(async () => cancel.click());
    expect(remove).not.toHaveBeenCalled();
    expect(onChanged).not.toHaveBeenCalled();
    expect(dialog.hasAttribute("open")).toBe(false);
  });

  it("confirm removes exactly that product and refreshes", async () => {
    remove.mockResolvedValue(undefined);
    const { host, onChanged, removeButton } = await setup();
    await act(async () => removeButton("Żel B").click());
    const confirm = [...host.querySelectorAll<HTMLButtonElement>("dialog button")].find((b) => b.textContent === t("common.remove"))!;
    await act(async () => confirm.click());
    expect(remove).toHaveBeenCalledWith("b");
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  it("a rejected removal shows an error and does not refresh", async () => {
    remove.mockRejectedValue(new Error("boom"));
    const { host, onChanged, removeButton } = await setup();
    await act(async () => removeButton("Żel A").click());
    const confirm = [...host.querySelectorAll<HTMLButtonElement>("dialog button")].find((b) => b.textContent === t("common.remove"))!;
    await act(async () => confirm.click());
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(t("races.fuel.own.removeError"));
    expect(onChanged).not.toHaveBeenCalled();
  });
});

// @vitest-environment jsdom
import { act, type ComponentProps } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";

const setDetails = vi.fn();
vi.mock("@wydolni/data/races", async (original) => ({ ...(await original<object>()), createRacesRepo: () => ({ setDetails }) }));

import { CourseCard } from "./CourseCard";
import { ShoesCard } from "./sections";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const onChanged = vi.fn();
async function mount(node: React.ReactElement) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(node));
  return host;
}
beforeEach(() => {
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
  setDetails.mockReset().mockRejectedValue(new Error("offline"));
  onChanged.mockReset();
});
afterEach(() => {
  document.body.innerHTML = "";
});

it("a race shoe that could not be saved says so", async () => {
  const shoes = [{ id: "s1", brand: "Szybkie", model: "Startowe", nickname: null, role: "race", status: "active", summary: { distanceM: 0 } }] as unknown as ComponentProps<typeof ShoesCard>["shoes"];
  const host = await mount(<ShoesCard raceId="r1" shoes={shoes} shoeId={undefined} onChanged={onChanged} />);
  const select = host.querySelector("select")!;
  await act(async () => {
    select.value = "s1";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(setDetails).toHaveBeenCalledWith("r1", { shoeId: "s1" });
  expect(host.textContent).toContain(t("common.saveError"));
  expect(onChanged).not.toHaveBeenCalled();
});

it("a course that could not be removed stays and says so", async () => {
  const course = { points: [], sourceDistanceM: 10_000, name: "Trasa" } as unknown as ComponentProps<typeof CourseCard>["course"];
  const host = await mount(<CourseCard raceId="r1" distanceKm={10} course={course} profile={null} intakes={[]} aidStationsKm={[]} intakeLabel={() => ""} onChanged={onChanged} />);
  await act(async () => [...host.querySelectorAll("button")].find((b) => b.textContent === t("races.course.remove"))!.click());
  await act(async () => [...host.querySelectorAll("dialog button")].map((b) => b as HTMLButtonElement).find((b) => b.textContent !== t("common.cancel"))!.click());
  expect(setDetails).toHaveBeenCalledTimes(1);
  expect(host.textContent).toContain(t("common.saveError"));
  expect(onChanged).not.toHaveBeenCalled();
});

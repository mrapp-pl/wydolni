// @vitest-environment jsdom
import { act, useSyncExternalStore } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addDays, todayLocal } from "@wydolni/core/calendar";
import { buildPanelSeed } from "../../../e2e/fixtures/panel-seed";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Like the app router: `useSearchParams` follows pushState and replaceState.
const listeners = new Set<() => void>();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => window.location.pathname,
  useSearchParams: () => new URLSearchParams(useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => window.location.search)),
}));

import { NutritionScreen } from "./NutritionScreen";

// The whole screen with its local store: slower than a unit test on a busy machine.
vi.setConfig({ testTimeout: 30_000 });

const today = todayLocal();
const yesterday = addDays(today, -1);
let root: Root;
let host: HTMLElement;
const replace = window.history.replaceState.bind(window.history);

async function until(ok: () => unknown) {
  await vi.waitFor(async () => {
    await act(async () => new Promise((r) => setTimeout(r, 5)));
    expect(ok()).toBeTruthy();
  }, 8000);
}
async function open(address: string) {
  replace(null, "", address);
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => root.render(<NutritionScreen />));
  await until(() => document.getElementById("waga"));
}
const shownDay = () => host.querySelector<HTMLInputElement>('input[type="date"]')?.value;
const mealChip = () => [...host.querySelectorAll("a")].find((a) => a.textContent === "Posiłek")?.getAttribute("href");
const click = (label: string) => act(() => host.querySelector<HTMLElement>(`[aria-label="${label}"]`)?.click());

beforeEach(async () => {
  Element.prototype.scrollIntoView = vi.fn();
  for (const [k, v] of Object.entries(await buildPanelSeed())) window.localStorage.setItem(k, v);
  window.history.replaceState = (...args) => {
    replace(...args);
    listeners.forEach((l) => l());
  };
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  window.localStorage.clear();
  window.history.replaceState = replace;
  replace(null, "", "/");
});

describe("nutrition day", () => {
  it("the meal chip stays on the day from the link", async () => {
    await open(`/app/zywienie?day=${yesterday}`);
    expect(shownDay()).toBe(yesterday);
    expect(mealChip()).toBe(`/app/zywienie?day=${yesterday}&focus=meal`);
  });

  it("the meal chip stays on a day picked on the screen, and going back to today really goes back", async () => {
    await open("/app/zywienie");
    click("Poprzedni dzień");
    await until(() => shownDay() === yesterday && document.getElementById("waga"));
    expect(mealChip()).toBe(`/app/zywienie?day=${yesterday}&focus=meal`);
    click("Następny dzień");
    await until(() => shownDay() === today && document.getElementById("waga"));
    expect(mealChip()).toBe("/app/zywienie?focus=meal");
  });

  it("?focus=meal opens the form on the linked day", async () => {
    await open(`/app/zywienie?day=${yesterday}&focus=meal`);
    await until(() => host.querySelector("#meals form"));
    expect(shownDay()).toBe(yesterday);
    expect(window.location.search).toBe(`?day=${yesterday}`);
  });

  it("a used request does not open the form again after leaving the day and coming back", async () => {
    await open("/app/zywienie?focus=meal");
    await until(() => host.querySelector("#meals form"));
    click("Poprzedni dzień");
    await until(() => shownDay() === yesterday && document.getElementById("waga"));
    expect(host.querySelector("#meals form")).toBeNull();
    click("Następny dzień");
    await until(() => shownDay() === today && document.getElementById("waga"));
    expect(host.querySelector("#meals form")).toBeNull();
  });

  it("a hash puts the cursor in its field once: another day loads without a jump", async () => {
    await open("/app/zywienie#waga");
    await until(() => document.activeElement?.id === "waga");
    const scrolled = vi.mocked(Element.prototype.scrollIntoView).mock.calls.length;
    click("Poprzedni dzień");
    await until(() => shownDay() === yesterday && document.getElementById("waga"));
    expect(document.activeElement?.id).not.toBe("waga");
    expect(vi.mocked(Element.prototype.scrollIntoView).mock.calls.length).toBe(scrolled);
  });
});

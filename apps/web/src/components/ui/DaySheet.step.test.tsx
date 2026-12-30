// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DaySheet } from "./DaySheet";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

HTMLDialogElement.prototype.showModal = function () {
  this.setAttribute("open", "");
};
HTMLDialogElement.prototype.close = function () {
  this.removeAttribute("open");
};

let root: ReturnType<typeof createRoot> | null = null;
afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = "";
});

function mount(onStep?: (d: -1 | 1) => void) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  act(() =>
    root!.render(
      <DaySheet open onClose={() => {}} title="x" closeLabel="Zamknij" onStep={onStep} stepLabels={{ prev: "Poprzedni dzień", next: "Następny dzień" }}>
        <input aria-label="Waga" />
        <p id="text">tekst</p>
      </DaySheet>,
    ),
  );
  return host;
}
const press = (el: Element, key: string, init: KeyboardEventInit = {}) =>
  act(() => void el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init })));

describe("DaySheet day stepping", () => {
  it("steps with the arrow keys and the buttons", () => {
    const onStep = vi.fn();
    const host = mount(onStep);
    press(host.querySelector("#text")!, "ArrowLeft");
    press(host.querySelector("#text")!, "ArrowRight");
    expect(onStep.mock.calls).toEqual([[-1], [1]]);
    act(() => host.querySelector<HTMLButtonElement>('button[aria-label="Następny dzień"]')!.click());
    expect(onStep).toHaveBeenLastCalledWith(1);
  });

  it("does not step while typing in a field or with a modifier", () => {
    const onStep = vi.fn();
    const host = mount(onStep);
    press(host.querySelector("input")!, "ArrowLeft");
    press(host.querySelector("#text")!, "ArrowLeft", { altKey: true });
    expect(onStep).not.toHaveBeenCalled();
  });

  it("shows no step buttons without onStep", () => {
    const host = mount();
    expect(host.querySelector('button[aria-label="Następny dzień"]')).toBeNull();
  });

  it("keeps the focus in the sheet when a step removes the focused control", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    const sheet = (day: string) => (
      <DaySheet open onClose={() => {}} title={day} closeLabel="Zamknij" onStep={() => {}}>
        <button key={day} type="button" data-day={day}>
          {day}
        </button>
      </DaySheet>
    );
    act(() => root!.render(sheet("sobota")));
    act(() => host.querySelector<HTMLButtonElement>('[data-day="sobota"]')!.focus());
    act(() => root!.render(sheet("niedziela")));
    expect(document.activeElement).toBe(host.querySelector("h2"));
  });
});

// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { pickMessages } from "@wydolni/ui-tokens/i18n/scoped";
import { RaceFilter } from "./RaceFilter";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const races = [
  { id: "a", name: "Półmaraton Łódzki", city: "Łódź", distancesKm: [21.0975] },
  { id: "b", name: "Bieg Gdyński", city: "Gdynia", distancesKm: [5] },
];

afterEach(() => {
  document.body.innerHTML = "";
});

function setup() {
  document.body.innerHTML = `<div id="host"></div><section data-race-month="2027-03"><ol><li data-race-id="a">a</li></ol></section><section data-race-month="2027-04"><ol><li data-race-id="b">b</li></ol></section>`;
  const root = createRoot(document.getElementById("host")!);
  act(() => root.render(<RaceFilter races={races} messages={pickMessages(["starty.filter"])} />));
  return root;
}

const type = (input: HTMLInputElement, value: string) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
};

describe("RaceFilter", () => {
  it("hides non-matching races and empty months, announces the count", () => {
    setup();
    type(document.querySelector("input")!, "lodz");
    expect(document.querySelector<HTMLElement>('[data-race-id="b"]')!.hidden).toBe(true);
    expect(document.querySelector<HTMLElement>('[data-race-month="2027-04"]')!.hidden).toBe(true);
    expect(document.querySelector<HTMLElement>('[data-race-id="a"]')!.hidden).toBe(false);
    expect(document.querySelector('[role="status"]')!.textContent).toBe("Pokazano: 1 z 2");
  });

  it("shows an empty state with a clear button that restores the list", () => {
    setup();
    type(document.querySelector("input")!, "zzz");
    const status = document.querySelector('[role="status"]')!;
    expect(status.textContent).toContain("Brak startów");
    expect(status.className).toContain("sr-only");
    // the visible empty state carries the same sentence and the clear action
    expect(document.body.textContent!.match(/Brak startów/g)).toHaveLength(2);
    const clear = [...document.querySelectorAll("button")].find((b) => b.textContent === "Wyczyść filtry")!;
    act(() => clear.click());
    expect(document.querySelector<HTMLElement>('[data-race-id="b"]')!.hidden).toBe(false);
    expect(document.querySelector("input")!.value).toBe("");
  });

  it("filters by distance chip and marks it pressed", () => {
    setup();
    const chip = [...document.querySelectorAll("button")].find((b) => b.textContent === "5 km")!;
    act(() => chip.click());
    expect(chip.getAttribute("aria-pressed")).toBe("true");
    expect(document.querySelector<HTMLElement>('[data-race-id="a"]')!.hidden).toBe(true);
  });
});

// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { ClearableCalc } from "./CalcWidget";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | undefined;

async function mount(url: string) {
  window.history.replaceState(null, "", url);
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root!.render(<ClearableCalc id="pace" />));
  await act(async () => new Promise((r) => setTimeout(r, 200)));
  return host;
}

const clearButton = (host: HTMLElement) => [...host.querySelectorAll("button")].find((b) => b.textContent === "Wyczyść pola");

afterEach(async () => {
  await act(async () => root?.unmount());
  document.body.innerHTML = "";
  window.history.replaceState(null, "", "/");
});

describe("ClearableCalc", () => {
  it("hides Clear while the form is pristine", async () => {
    const host = await mount("/kalkulatory/tempo");
    expect(clearButton(host)).toBeUndefined();
  });

  it("shows Clear after a shared link, strips params, empties fields, focuses the first input and announces", async () => {
    const host = await mount("/kalkulatory/tempo?s=time&t=50:00");
    const before = clearButton(host);
    expect(before).toBeDefined();
    await act(async () => before!.click());
    expect(window.location.search).toBe("");
    expect(clearButton(host)).toBeUndefined();
    expect(host.querySelector('[role="status"]')?.textContent).toBe("Pola wyczyszczone");
    // The calculator is loaded lazily, so under load its first field can mount after the click: focus follows it.
    for (let i = 0; i < 40 && document.activeElement?.tagName !== "INPUT"; i++) {
      await act(async () => new Promise((r) => setTimeout(r, 50)));
    }
    expect(document.activeElement?.tagName).toBe("INPUT");
  });
});

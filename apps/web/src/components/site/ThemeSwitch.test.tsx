// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { ThemeSwitch } from "./ThemeSwitch";

const labels = { title: "Wygląd", group: "Motyw", system: "Systemowy", light: "Jasny", dark: "Ciemny" };

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  document.body.innerHTML = "";
  document.documentElement.removeAttribute("data-theme");
  window.localStorage.clear();
});

function mount() {
  const host = document.createElement("div");
  document.body.appendChild(host);
  act(() => createRoot(host).render(<ThemeSwitch labels={labels} />));
  return host;
}

describe("ThemeSwitch", () => {
  it("exposes a labelled radio group with the current choice checked", () => {
    const host = mount();
    expect(host.querySelector("fieldset legend")?.textContent).toBe("Motyw");
    const checked = host.querySelectorAll<HTMLInputElement>('input[type="radio"]:checked');
    expect(checked).toHaveLength(1);
    expect(checked[0]?.value).toBe("system");
  });

  it("applies and persists the dark choice, and returns to system", () => {
    const host = mount();
    const radios = [...host.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
    act(() => radios.find((r) => r.value === "dark")?.click());
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(window.localStorage.getItem("wydolni:theme")).toBe("dark");
    expect(host.querySelector<HTMLInputElement>("input:checked")?.value).toBe("dark");
    act(() => radios.find((r) => r.value === "system")?.click());
    expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
    expect(window.localStorage.getItem("wydolni:theme")).toBeNull();
  });

  it("is hidden in print", () => {
    expect(mount().firstElementChild?.className).toContain("print:hidden");
  });
});

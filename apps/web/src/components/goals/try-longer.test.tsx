// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { TryLongerRange, hasValues } from "./ui";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("hasValues", () => {
  it("rozpoznaje puste i niepuste serie", () => {
    expect(hasValues([{ values: [null, null] }])).toBe(false);
    expect(hasValues([{ values: [null] }, { values: [null, 70.2] }])).toBe(true);
    expect(hasValues([])).toBe(false);
  });
});

describe("TryLongerRange", () => {
  it("pokazuje długość zakresu i wywołuje wybór po kliknięciu", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const onPick = vi.fn();
    const root = createRoot(host);
    await act(async () => root.render(<TryLongerRange weeks={26} onPick={onPick} />));
    const button = host.querySelector("button");
    expect(button?.textContent).toBe("Pokaż 26 tyg.");
    await act(async () => button?.click());
    expect(onPick).toHaveBeenCalledOnce();
    await act(async () => root.unmount());
    host.remove();
  });
});

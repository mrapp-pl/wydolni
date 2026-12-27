// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NearViewport } from "./NearViewport";
import { PrintButton } from "./PrintButton";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("NearViewport", () => {
  it("calls once, only when the content comes near", () => {
    let report: (entries: { isIntersecting: boolean }[]) => void = () => undefined;
    const disconnect = vi.fn();
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: typeof report) {
          report = callback;
        }
        observe() {}
        disconnect = disconnect;
      },
    );
    const onNear = vi.fn();
    act(() => root.render(<NearViewport onNear={onNear}>table</NearViewport>));
    act(() => report([{ isIntersecting: false }]));
    expect(onNear).not.toHaveBeenCalled();
    act(() => report([{ isIntersecting: true }]));
    expect(onNear).toHaveBeenCalledTimes(1);
    expect(disconnect).toHaveBeenCalled();
  });

  it("calls at once in a browser without IntersectionObserver", () => {
    const onNear = vi.fn();
    act(() => root.render(<NearViewport onNear={onNear}>table</NearViewport>));
    expect(onNear).toHaveBeenCalledTimes(1);
  });
});

describe("NearViewport on screens that read at once", () => {
  it("does not wait for the scroll", () => {
    vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(min-width: 768px)" }));
    const onNear = vi.fn();
    act(() => root.render(<NearViewport atOnceOn="(min-width: 768px)" onNear={onNear}>table</NearViewport>));
    expect(onNear).toHaveBeenCalledTimes(1);
  });
});

describe("PrintButton with data to prepare", () => {
  it("shows that it is loading and opens one window after two taps", async () => {
    const print = vi.fn();
    vi.stubGlobal("print", print);
    let ready: () => void = () => undefined;
    const prepare = vi.fn(() => new Promise<void>((resolve) => (ready = resolve)));
    act(() => root.render(<PrintButton label="Print" prepare={prepare} />));
    const button = host.querySelector("button")!;
    act(() => {
      button.click();
      button.click();
    });
    expect(button.getAttribute("aria-busy")).toBe("true");
    act(() => button.click());
    expect(print).not.toHaveBeenCalled();
    await act(async () => ready());
    expect(prepare).toHaveBeenCalledTimes(1);
    expect(print).toHaveBeenCalledTimes(1);
    expect(button.getAttribute("aria-busy")).not.toBe("true");
  });

  it("opens the print window after the data, also when loading it failed", async () => {
    const steps: string[] = [];
    vi.stubGlobal("print", () => steps.push("print"));
    const click = async (prepare: () => Promise<void>) => {
      act(() => root.render(<PrintButton label="Print" prepare={prepare} />));
      await act(async () => {
        host.querySelector("button")!.click();
        await new Promise((resolve) => setTimeout(resolve, 5));
      });
    };
    await click(async () => void steps.push("data"));
    expect(steps).toEqual(["data", "print"]);
    await click(() => Promise.reject(new Error("offline")));
    expect(steps).toEqual(["data", "print", "print"]);
  });
});

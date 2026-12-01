import { describe, expect, it, vi } from "vitest";
import { holdWakeLock, type VisibilityTarget } from "./wake-lock";

function fakeDoc() {
  const listeners = new Set<() => void>();
  const doc: VisibilityTarget & { visibilityState: string; fire(): void } = {
    visibilityState: "visible",
    addEventListener: (_t, fn) => void listeners.add(fn),
    removeEventListener: (_t, fn) => void listeners.delete(fn),
    fire: () => listeners.forEach((f) => f()),
  };
  return { doc, listeners };
}
function fakeApi() {
  const released: number[] = [];
  let n = 0;
  const request = vi.fn(async () => {
    const id = ++n;
    return { release: async () => void released.push(id) };
  });
  return { api: { request }, request, released };
}
const tick = () => new Promise((r) => setTimeout(r, 0));

describe("holdWakeLock", () => {
  it("pobiera blokadę od razu", async () => {
    const { api, request } = fakeApi();
    const { doc } = fakeDoc();
    holdWakeLock(api, doc, () => undefined);
    await tick();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("po powrocie do karty pobiera blokadę ponownie, w tle nie", async () => {
    const { api, request } = fakeApi();
    const { doc } = fakeDoc();
    holdWakeLock(api, doc, () => undefined);
    await tick();
    doc.visibilityState = "hidden";
    doc.fire();
    await tick();
    expect(request).toHaveBeenCalledTimes(1);
    doc.visibilityState = "visible";
    doc.fire();
    await tick();
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("stop zwalnia blokadę i odłącza nasłuch", async () => {
    const { api, request, released } = fakeApi();
    const { doc, listeners } = fakeDoc();
    const stop = holdWakeLock(api, doc, () => undefined);
    await tick();
    stop();
    await tick();
    expect(released).toEqual([1]);
    expect(listeners.size).toBe(0);
    doc.fire();
    await tick();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("stop przed zakończeniem żądania zwalnia spóźnioną blokadę", async () => {
    const { api, released } = fakeApi();
    const { doc } = fakeDoc();
    const stop = holdWakeLock(api, doc, () => undefined);
    stop();
    await tick();
    expect(released).toEqual([1]);
  });

  it("zgłasza brak API i odrzucone żądanie", async () => {
    const none = vi.fn();
    holdWakeLock(undefined, fakeDoc().doc, none);
    expect(none).toHaveBeenCalledTimes(1);
    const rejected = vi.fn();
    holdWakeLock({ request: async () => Promise.reject(new Error("x")) }, fakeDoc().doc, rejected);
    await tick();
    expect(rejected).toHaveBeenCalledTimes(1);
  });
});

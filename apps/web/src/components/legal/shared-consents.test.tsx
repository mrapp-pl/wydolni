// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createConsentsRepo } from "@wydolni/data/consents";
import { getStore } from "@/lib/data";
import { ConsentGate } from "./ConsentGate";
import { notifyConsentsChanged } from "./useConsents";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const evidence = { text: "test", channel: "web" } as const;
const consents = () => createConsentsRepo(getStore());
let host: HTMLElement;
let root: Root;

beforeEach(() => {
  window.localStorage.clear();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

const screen = (
  <ConsentGate purpose="nutrition_data">
    <p>meals</p>
    <ConsentGate purpose="health_data" fallback={<p>no health consent</p>}>
      <p>weight</p>
    </ConsentGate>
  </ConsentGate>
);

describe("consents shared below a gate", () => {
  it("reads the consents once for the whole screen", async () => {
    await consents().grant("nutrition_data", evidence);
    await consents().grant("health_data", evidence);
    const read = vi.spyOn(Storage.prototype, "getItem");
    await act(async () => root.render(screen));
    expect(host.textContent).toBe("mealsweight");
    expect(read.mock.calls.filter(([key]) => key.endsWith(":consents"))).toHaveLength(1);
  });

  it("each gate still checks its own consent, and a withdrawal closes the inner one at once", async () => {
    await consents().grant("nutrition_data", evidence);
    await act(async () => root.render(screen));
    expect(host.textContent).toBe("mealsno health consent");
    await consents().grant("health_data", evidence);
    await act(async () => notifyConsentsChanged());
    expect(host.textContent).toBe("mealsweight");
    await consents().withdraw("health_data", evidence);
    await act(async () => notifyConsentsChanged());
    expect(host.textContent).toBe("mealsno health consent");
  });
});

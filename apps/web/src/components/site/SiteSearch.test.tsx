// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SearchEntry } from "@wydolni/core/site-search";
import { ANNOUNCE_DELAY_MS, SiteSearch, type SiteSearchLabels } from "./SiteSearch";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const labels: SiteSearchLabels = {
  label: "Search",
  empty: "No results",
  popular: "Popular",
  truncated: "Truncated",
  report: "Suggest a page",
  reportTitle: "Idea: {phrase}",
  reportProblem: "Looked for “{phrase}”",
  newTab: "(new tab)",
  count: { one: "{count} result", few: "{count} results", many: "{count} results", other: "{count} results" },
  kinds: { calculator: "Calculator", tool: "Tool", guide: "Guide", term: "Term", plan: "Plan", city: "City", race: "Race", unit: "Unit" },
};
const entries: SearchEntry[] = ["pace", "pacer", "pacing", "paces"].map((title) => ({ title, description: "", href: `/${title}`, kind: "guide" }));

function setValue(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("SiteSearch live region (#1112)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = "";
  });

  async function mount() {
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => createRoot(host).render(<SiteSearch entries={entries} labels={labels} />));
    return {
      input: host.querySelector("input") as HTMLInputElement,
      live: () => host.querySelector('[role="status"]')?.textContent ?? "",
      visible: () => host.querySelector('p[aria-hidden="true"]')?.textContent ?? "",
    };
  }

  it("announces once after a pause in typing, while the visible count updates immediately", async () => {
    const { input, live, visible } = await mount();
    for (const q of ["p", "pa", "pac", "pace"]) {
      await act(async () => setValue(input, q));
      await act(async () => vi.advanceTimersByTime(100));
      expect(live()).toBe("");
    }
    expect(visible()).toBe("3 results");
    await act(async () => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
    expect(live()).toBe("3 results");
  });

  it("announces the empty-state message after the pause", async () => {
    const { input, live, visible } = await mount();
    await act(async () => setValue(input, "zzz"));
    expect(visible()).toBe("No results");
    expect(live()).toBe("");
    await act(async () => vi.advanceTimersByTime(ANNOUNCE_DELAY_MS));
    expect(live()).toBe("No results");
  });
});

describe("SiteSearch empty-result idea link (#1102)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  async function search(q: string) {
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => createRoot(host).render(<SiteSearch entries={entries} labels={labels} />));
    await act(async () => setValue(host.querySelector("input") as HTMLInputElement, q));
    return host.querySelector<HTMLAnchorElement>('a[href^="https://github.com/"]');
  }

  it("is hidden while there are results", async () => {
    expect(await search("pace")).toBeNull();
  });

  it("carries the phrase literally (`$&`, emoji) and caps it at 80 characters", async () => {
    const a = await search("zzz$&🏃" + "x".repeat(100));
    const url = new URL(a?.href ?? "");
    const title = url.searchParams.get("title") ?? "";
    expect(title.startsWith("Idea: zzz$&🏃x")).toBe(true);
    expect([...title.replace("Idea: ", "")]).toHaveLength(80);
    expect(url.searchParams.get("template")).toBe("pomysl.yml");
  });
});

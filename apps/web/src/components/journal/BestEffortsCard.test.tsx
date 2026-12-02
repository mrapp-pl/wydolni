// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { syntheticSamples } from "@wydolni/core/activity-fixtures";
import { BestEffortsCard } from "./BestEffortsCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const flat = syntheticSamples([{ durationS: 2400, speed: 5 }], { withDistance: true }); // 200 s/km
const climb = syntheticSamples([{ durationS: 2400, speed: 5, climbM: 720 }], { withDistance: true });

async function mount(source: string, samples: typeof flat | undefined) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<BestEffortsCard source={source} samples={samples} />));
  return host;
}

describe("BestEffortsCard", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("shows a row per window with time/distance and pace", async () => {
    const host = await mount("file", flat);
    const rows = [...host.querySelectorAll("tbody tr")].map((r) => r.textContent);
    expect(rows).toHaveLength(4);
    expect(rows[0]).toContain("5 km");
    expect(rows[0]).toContain("16:40");
    expect(rows[0]).toContain("3:20");
    expect(rows[2]).toContain("20 min");
    expect(host.textContent).not.toMatch(/\d:60/);
    expect(host.textContent).not.toContain("*");
  });

  it("marks steep windows with a note", async () => {
    const host = await mount("file", climb);
    expect(host.textContent).toContain("*");
    expect(host.textContent).toContain("Wyraźne nachylenie");
  });

  it("renders nothing for Strava activities", async () => {
    expect((await mount("strava", flat)).querySelector("h2")).toBeNull();
  });

  it("renders nothing without samples", async () => {
    expect((await mount("file", undefined)).querySelector("h2")).toBeNull();
    expect((await mount("file", [])).querySelector("h2")).toBeNull();
  });
});

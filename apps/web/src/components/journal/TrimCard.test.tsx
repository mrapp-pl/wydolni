// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { syntheticSamples } from "@wydolni/core/activity-fixtures";
import { TrimCard } from "./TrimCard";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const samples = syntheticSamples([{ durationS: 1800, speed: 4 }], { withDistance: true }); // 7.2 km, 250 s/km

async function mount(props: Partial<Parameters<typeof TrimCard>[0]> = {}) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () =>
    createRoot(host).render(
      <TrimCard title="Bieg" sport="run" startedAt="2026-12-01T07:00:00.000Z" localDate="2026-12-01" source="file" samples={samples} {...props} />,
    ),
  );
  return host;
}

describe("TrimCard", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("shows two sliders and a download button for a GPS activity", async () => {
    const host = await mount();
    expect(host.querySelectorAll('input[type="range"]')).toHaveLength(2);
    expect(host.querySelector("button")?.disabled).toBe(false);
    expect(host.textContent).toContain("Po przycięciu");
  });

  it("renders nothing for Strava data or activities without a route", async () => {
    expect((await mount({ source: "strava" })).textContent).toBe("");
    expect((await mount({ samples: syntheticSamples([{ durationS: 600, speed: 3 }], { noGps: true }) })).textContent).toBe("");
  });
});

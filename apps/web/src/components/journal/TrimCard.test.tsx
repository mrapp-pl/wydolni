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
    const download = [...host.querySelectorAll("button")].find((b) => b.textContent?.includes("Pobierz"));
    expect(download?.disabled).toBe(false);
    expect(host.textContent).toContain("Po przycięciu");
  });

  it("renders nothing for Strava data or activities without a route", async () => {
    expect((await mount({ source: "strava" })).textContent).toBe("");
    expect((await mount({ samples: syntheticSamples([{ durationS: 600, speed: 3 }], { noGps: true }) })).textContent).toBe("");
  });

  it("exposes screen-reader value text and labelled step buttons on both sliders", async () => {
    const host = await mount();
    const sliders = [...host.querySelectorAll<HTMLInputElement>('input[type="range"]')];
    expect(sliders[0]?.getAttribute("aria-valuetext")).toBe("0,00 km");
    expect(sliders[1]?.getAttribute("aria-valuetext")).toBe("7,20 km");
    const labels = [...host.querySelectorAll("button[aria-label]")].map((b) => b.getAttribute("aria-label"));
    expect(labels).toEqual(["Początek: wcześniej", "Początek: później", "Koniec: wcześniej", "Koniec: później"]);
  });

  it("step buttons move the range and keep start below end", async () => {
    const host = await mount();
    const click = async (label: string) =>
      act(async () => {
        host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)?.click();
      });
    await click("Początek: później");
    const sliders = () => [...host.querySelectorAll<HTMLInputElement>('input[type="range"]')];
    expect(sliders()[0]?.getAttribute("aria-valuetext")).toBe("0,05 km");
    for (let i = 0; i < 200; i += 1) await click("Koniec: wcześniej");
    const [from, to] = sliders();
    expect(Number(to?.value)).toBeGreaterThan(Number(from?.value));
    expect(to?.getAttribute("aria-valuetext")).not.toBe("0,00 km");
  });
});

// @vitest-environment jsdom
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { DEVICE_SOURCES, IMPORT_DEVICES } from "@wydolni/core/import-picker";
import { ImportPicker, importTarget } from "./ImportPicker";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  document.body.innerHTML = "";
});

const button = (host: HTMLElement, text: string) => [...host.querySelectorAll("button")].find((b) => b.textContent === text)!;

async function mount() {
  // Stand-in for the Garmin card that the page renders under the picker.
  document.body.innerHTML = '<div id="host"></div><section><h2 id="garmin-import-title">Import z Garmin</h2></section>';
  Element.prototype.scrollIntoView = () => {};
  const host = document.getElementById("host")!;
  await act(async () => createRoot(host).render(<ImportPicker />));
  return host;
}

describe("ImportPicker (#2190)", () => {
  it("every device leads to an import that exists: a card on Połączenia or another panel screen", () => {
    const page = readFileSync(join(__dirname, "../../app/app/polaczenia/page.tsx"), "utf8");
    const cards = ["GarminImportCard", "AppleHealthImportCard", "FitbitImportCard", "WellnessCsvImportCard"].map((c) => {
      expect(page).toContain(`<${c} />`);
      return readFileSync(join(__dirname, `${c}.tsx`), "utf8");
    });
    for (const d of IMPORT_DEVICES) {
      for (const source of DEVICE_SOURCES[d]) {
        const target = importTarget(source);
        if ("card" in target) expect(cards.join("\n"), `${d} → #${target.card}`).toContain(`id="${target.card}"`);
        else expect(existsSync(join(__dirname, "../../app", target.href, "page.tsx")), `${d} → ${target.href}`).toBe(true);
      }
    }
    expect(page).toContain("<ImportPicker />");
  });

  it("a chip shows the numbered steps for that device and where to go", async () => {
    const host = await mount();
    expect(host.querySelector("ol")).toBeNull();
    const strava = button(host, "Strava");
    expect(strava.getAttribute("aria-pressed")).toBe("false");
    expect(document.getElementById(strava.getAttribute("aria-controls")!)).not.toBeNull();
    await act(async () => strava.click());
    expect(strava.getAttribute("aria-pressed")).toBe("true");
    expect(host.querySelectorAll("ol li")).toHaveLength(3);
    expect(host.querySelector("a")!.getAttribute("href")).toBe("/app/dziennik");
  });

  it("the button of a card on this page moves focus to its heading", async () => {
    const host = await mount();
    await act(async () => button(host, "Garmin").click());
    await act(async () => button(host, "Przejdź do karty „Import z Garmin”").click());
    expect(document.activeElement?.id).toBe("garmin-import-title");
  });

  it("before the health-data consent the button leads to the consent card in place of the import", async () => {
    const host = await mount();
    document.getElementById("garmin-import-title")!.closest("section")!.outerHTML = '<div id="health-imports"><section><h2 id="gate">Dane o zdrowiu</h2></section></div>';
    await act(async () => button(host, "Garmin").click());
    await act(async () => button(host, "Przejdź do karty „Import z Garmin”").click());
    expect(document.activeElement?.id).toBe("gate");
  });
});

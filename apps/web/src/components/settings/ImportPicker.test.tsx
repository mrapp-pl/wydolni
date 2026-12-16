// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { IMPORT_DEVICES, IMPORT_TARGETS, ImportPicker } from "./ImportPicker";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  document.body.innerHTML = "";
  window.localStorage.clear();
});

async function mount() {
  const host = document.createElement("div");
  // Stand-in for the Garmin card that the page renders under the picker.
  host.innerHTML = '<section id="garmin-card"><h2 id="garmin-import-title">Import z Garmin</h2></section>';
  const pickerHost = document.createElement("div");
  document.body.append(pickerHost, host);
  Element.prototype.scrollIntoView = () => {};
  const root = createRoot(pickerHost);
  await act(async () => root.render(<ImportPicker />));
  return { pickerHost, root };
}

describe("ImportPicker (#2190)", () => {
  it("every device leads to an existing import: a card heading on Połączenia or another panel screen", () => {
    const page = readFileSync(join(__dirname, "../../app/app/polaczenia/page.tsx"), "utf8");
    const cards = ["GarminImportCard", "AppleHealthImportCard", "WellnessCsvImportCard"].map((c) => readFileSync(join(__dirname, `${c}.tsx`), "utf8")).join("\n");
    for (const d of IMPORT_DEVICES) {
      expect(IMPORT_TARGETS[d].length, d).toBeGreaterThan(0);
      for (const target of IMPORT_TARGETS[d]) {
        if ("card" in target) expect(cards, `${d} → #${target.card}`).toContain(`id="${target.card}"`);
        else expect(["/app/dziennik", "/app/zywienie"]).toContain(target.href);
      }
    }
    expect(page).toContain("<ImportPicker />");
  });

  it("chips are toggle buttons pointing at the card they open", async () => {
    const { pickerHost, root } = await mount();
    const garmin = [...pickerHost.querySelectorAll("button")].find((b) => b.textContent === "Garmin")!;
    expect(garmin.getAttribute("aria-pressed")).toBe("false");
    expect(garmin.getAttribute("aria-controls")).toBe("garmin-import-title");
    await act(async () => garmin.click());
    expect(garmin.getAttribute("aria-pressed")).toBe("true");
    expect(document.activeElement?.id).toBe("garmin-import-title");
    expect(pickerHost.textContent).toContain("Import z Garmin");
    expect(window.localStorage.getItem("wydolni:connectionsDevice")).toBe("garmin");
    await act(async () => root.unmount());
  });

  it("restores the last choice on this device after mount", async () => {
    window.localStorage.setItem("wydolni:connectionsDevice", "scale");
    const { pickerHost, root } = await mount();
    const scale = [...pickerHost.querySelectorAll("button")].find((b) => b.textContent === "Waga łazienkowa")!;
    expect(scale.getAttribute("aria-pressed")).toBe("true");
    expect(pickerHost.textContent).toContain("CSV");
    await act(async () => root.unmount());
  });
});

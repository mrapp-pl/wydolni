// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const replacePlanned = vi.hoisted(() => vi.fn());
vi.mock("./data", () => ({ repos: () => ({ plan: { replacePlanned } }) }));
const download = vi.fn<(blob: Blob, name: string) => void>();
vi.mock("../../lib/download", () => ({ downloadBlob: (b: Blob, n: string) => download(b, n) }));

import { RunWalkPanel } from "./RunWalkPanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function mountOpen() {
  window.location.hash = "#od-zera";
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<RunWalkPanel today="2026-11-30" onSaved={() => undefined} />));
  return host;
}

describe("RunWalkPanel — eksport do kalendarza (.ics)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    download.mockReset();
    window.location.hash = "";
  });

  it("pobiera plik .ics z 30 treningami o wybranej godzinie", async () => {
    const host = await mountOpen();
    const button = [...host.querySelectorAll("button")].find((b) => b.textContent === "Pobierz do kalendarza (.ics)")!;
    await act(async () => button.click());
    expect(download).toHaveBeenCalledTimes(1);
    const [blob, name] = download.mock.calls[0]!;
    expect(name).toBe("wydolni-plan-marszobiegu.ics");
    const text = await new Promise<string>((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.readAsText(blob);
    });
    expect(text.match(/BEGIN:VEVENT/g)).toHaveLength(30);
    expect(text).toContain("T180000");
  });

  it("zła godzina nie pobiera pliku i pokazuje komunikat", async () => {
    const host = await mountOpen();
    const input = host.querySelector<HTMLInputElement>("#run-walk-ics-time")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, "");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const button = [...host.querySelectorAll("button")].find((b) => b.textContent === "Pobierz do kalendarza (.ics)")!;
    await act(async () => button.click());
    expect(download).not.toHaveBeenCalled();
    expect(host.querySelector("[role=alert]")?.textContent).toContain("godzinę");
  });
});

describe("RunWalkPanel: saving the plan", () => {
  it("a failed save says so, keeps the panel open and can be repeated", async () => {
    replacePlanned.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({ removed: 0, added: 30, coachKept: 0 });
    const host = await mountOpen();
    const save = () => [...host.querySelectorAll("button")].find((b) => b.textContent === "Zapisz plan");
    await act(async () => save()!.click());
    expect(host.textContent).toContain("Nie udało się zapisać planu. Spróbuj ponownie.");
    await act(async () => save()!.click());
    expect(host.textContent).not.toContain("Nie udało się zapisać planu.");
    expect(save()).toBeUndefined();
  });
});

// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

const save = vi.fn<(input: unknown) => Promise<unknown>>();
vi.mock("./data", () => ({ repos: () => ({ zones: { save }, profile: { save, addVersion: save } }) }));

import { ZonesForm } from "./ProfileView";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

async function mount(current: Parameters<typeof ZonesForm>[0]["current"]) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(<ZonesForm current={current} today="2026-11-30" onSaved={() => {}} />));
  return host;
}

describe("ZonesForm — uproszczony start (#1055)", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    save.mockReset();
  });

  it("pusta historia: „Bez wyniku”, bez pola czasu, pola badania zwinięte, HRmax i LTHR mają opisy", async () => {
    const host = await mount(null);
    expect(host.querySelector<HTMLSelectElement>("select")!.value).toBe("none");
    expect(host.textContent).not.toContain("Wynik bazowy — czas");
    const details = host.querySelector("details")!;
    expect(details.open).toBe(false);
    expect(details.textContent).toContain("LT1");
    expect(details.textContent).toContain("LT2");
    expect(host.textContent).toContain("Najwyższe tętno, jakie osiągasz");
    expect(host.textContent).toContain("Tętno, przy którym wysiłek");
  });
});

/** Wpisuje wartość jak użytkownik (React słucha natywnego settera i zdarzenia input). */
async function type(host: HTMLElement, label: string, value: string) {
  const id = [...host.querySelectorAll("label")].find((l) => l.textContent === label)!.htmlFor;
  const input = host.querySelector<HTMLInputElement>(`[id="${id}"]`)!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  return input;
}
const LABELS = ["Strefa 1 od", "Strefa 1 do", "Strefa 2 do", "Strefa 3 do", "Strefa 4 do", "Strefa 5 do"];
const saveButton = (host: HTMLElement) => [...host.querySelectorAll("button")].find((b) => b.textContent === "Zapisz nową wersję")!;

describe("ZonesForm — strefy z raportu z badania", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    save.mockReset();
  });

  it("sześć granic: podgląd i zapis biorą je zamiast stref wyliczonych", async () => {
    save.mockResolvedValue({});
    const host = await mount(null);
    for (const [i, v] of ["110", "130", "150", "165", "178", "190"].entries()) await type(host, LABELS[i]!, v);
    expect(host.textContent).toContain("z raportu z badania");
    expect(host.textContent).toContain("166–178");
    await act(async () => saveButton(host).click());
    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0]![0]).toMatchObject({ source: "lab_test", validFrom: "2026-11-30", hrZones: { report: [110, 130, 150, 165, 178, 190] } });
  });

  it("niepełne albo nierosnące granice: błąd przy polu i brak zapisu", async () => {
    const host = await mount(null);
    await type(host, LABELS[0]!, "110");
    await type(host, LABELS[1]!, "130");
    const third = await type(host, LABELS[2]!, "125");
    expect(third.getAttribute("aria-invalid")).toBe("true");
    expect(host.textContent).toContain("Ta granica musi być wyższa od poprzedniej.");
    expect(host.textContent).not.toContain("Uzupełnij tę granicę");
    await act(async () => saveButton(host).click());
    expect(save).not.toHaveBeenCalled();
    expect(host.textContent).toContain("Uzupełnij tę granicę");
    expect(host.querySelector("details")!.open).toBe(true);
  });

  it("zapisana wersja wypełnia pola; wcześniejsza data ostrzega, że wersja trafi do historii", async () => {
    const host = await mount({
      id: "z1", valid_from: "2026-11-20", hr_max: 190, lthr: null, lt1_hr: null, lt2_hr: null, lt2_pace_s_per_km: null, pace_zones: null,
      hr_zones: { source: "lab", zones: [], report: [110, 130, 150, 165, 178, 190] },
    } as unknown as Parameters<typeof mount>[0]);
    expect(host.querySelector("details")!.open).toBe(true);
    expect((await type(host, LABELS[3]!, "166")).value).toBe("166");
    expect(host.textContent).not.toContain("trafi do historii");
    await type(host, "Obowiązuje od", "2026-11-10");
    expect(host.textContent).toContain("Jest już nowsza wersja, z 20 listopada 2026");
  });
});

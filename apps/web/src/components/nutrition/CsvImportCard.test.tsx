// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it, vi } from "vitest";
import { CsvImportCard } from "./CsvImportCard";
import type { Repos } from "./model";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const CSV = "Data;Posiłek;Nazwa;Kalorie\n03.12.2026;Śniadanie;Płatki;228\n03.12.2026;Obiad;Kurczak;520\nzła;Obiad;X;1\n";

async function setup(existing: Array<{ day: string; name: string; kcal: number }> = []) {
  const addMeal = vi.fn(async () => ({}));
  const repos = { nutrition: { meals: { list: async () => existing }, addMeal } } as unknown as Repos;
  const host = document.createElement("div");
  document.body.append(host);
  const onSaved = vi.fn();
  await act(async () => createRoot(host).render(<CsvImportCard repos={repos} onSaved={onSaved} />));
  return { host, addMeal, onSaved };
}

async function choose(host: HTMLElement, text: string) {
  const input = host.querySelector<HTMLInputElement>('[data-testid="csv-file-input"]')!;
  const file = new File([text], "dziennik.csv", { type: "text/csv" });
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  await act(async () => {
    input.dispatchEvent(new Event("change", { bubbles: true }));
    await new Promise((r) => setTimeout(r, 50));
  });
}

describe("CsvImportCard", () => {
  it("renders the idle state without saving anything", async () => {
    const { host, addMeal } = await setup();
    expect(host.textContent).toContain("Import dziennika jedzenia (CSV)");
    expect(addMeal).not.toHaveBeenCalled();
  });
  it("shows a preview with skipped rows and saves only after confirm", async () => {
    const { host, addMeal, onSaved } = await setup();
    await choose(host, CSV);
    expect(host.textContent).toContain("posiłki do dodania: 2");
    expect(host.textContent).toContain("Pominięte wiersze: 1");
    expect(addMeal).not.toHaveBeenCalled();
    const btn = [...host.querySelectorAll("button")].find((b) => b.textContent === "Dodaj 2 posiłków")!;
    await act(async () => btn.click());
    expect(addMeal).toHaveBeenCalledTimes(2);
    expect(host.textContent).toContain("Dodano 2 posiłków");
    expect(onSaved).toHaveBeenCalled();
  });
  it("adds nothing when every row is already logged", async () => {
    const { host, addMeal } = await setup([{ day: "2026-12-03", name: "płatki", kcal: 228 }, { day: "2026-12-03", name: "Kurczak", kcal: 520 }]);
    await choose(host, CSV);
    expect(host.textContent).toContain("nic do dodania");
    expect([...host.querySelectorAll("button")].some((b) => b.textContent?.startsWith("Dodaj"))).toBe(false);
    expect(addMeal).not.toHaveBeenCalled();
  });
  it("shows a plain-Polish file error", async () => {
    const { host } = await setup();
    await choose(host, "Foo;Bar\n1;2\n");
    expect(host.textContent).toContain("Nie znaleźliśmy kolumny z kaloriami");
  });
});

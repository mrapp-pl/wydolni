// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { parseExerciseList } from "@wydolni/core/strength-library";
import { describe, expect, it, vi } from "vitest";
import { LibraryPicker, type PickedExercise } from "./LibraryPicker";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const library = parseExerciseList("[Tył uda]\nSL RDL\thttps://youtu.be/a\nNordic Curl\thttps://youtu.be/b\n[Łydka]\nSL Calf Raise\thttps://youtu.be/c")
  .map((e, i) => ({ ...e, id: `l${i}` }));

async function mount(entries = library) {
  const onAdd = vi.fn<(picked: PickedExercise[]) => void>();
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => {
    createRoot(host).render(<LibraryPicker label="A" library={entries} onAdd={onAdd} onClose={() => {}} />);
  });
  return { host, onAdd };
}

async function type(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

const boxFor = (host: HTMLElement, name: string) =>
  Array.from(host.querySelectorAll("label")).find((l) => l.textContent?.startsWith(name))!.querySelector("input")!;
const button = (host: HTMLElement, text: string) => Array.from(host.querySelectorAll("button")).find((b) => b.textContent === text)!;

describe("LibraryPicker", () => {
  it("groups the library and adds ticked exercises in the order they were ticked", async () => {
    const { host, onAdd } = await mount();
    expect(Array.from(host.querySelectorAll("summary")).map((s) => s.textContent)).toEqual(["Tył uda · 2", "Łydka · 1"]);
    expect(button(host, "Dodaj zaznaczone").disabled).toBe(true);
    await act(async () => boxFor(host, "SL Calf Raise").click());
    await act(async () => boxFor(host, "SL RDL").click());
    expect(host.querySelector('[role="status"]')?.textContent).toBe("Zaznaczone: 2");
    await act(async () => button(host, "Dodaj zaznaczone").click());
    expect(onAdd.mock.calls[0]![0].map((e) => [e.name, e.catalogKey, e.videoUrl])).toEqual([
      ["SL Calf Raise", "single-leg-calf-raise", "https://youtu.be/c"],
      ["SL RDL", "single-leg-rdl", "https://youtu.be/a"],
    ]);
    host.remove();
  });

  it("searches the library and the catalog, without repeating an exercise the library has", async () => {
    const { host } = await mount();
    await type(host.querySelector<HTMLInputElement>('input[type="search"]')!, "rdl");
    const headings = Array.from(host.querySelectorAll("h4")).map((h) => h.textContent);
    expect(headings).toEqual(["Twoja biblioteka", "Katalog aplikacji"]);
    const names = Array.from(host.querySelectorAll("li label")).map((l) => l.textContent ?? "");
    expect(names.filter((n) => n.startsWith("Rumuński martwy ciąg na jednej nodze"))).toEqual([]);
    expect(names.some((n) => n.startsWith("Rumuński martwy ciąg"))).toBe(true);
    await type(host.querySelector<HTMLInputElement>('input[type="search"]')!, "xyzxyz");
    expect(host.textContent).toContain("Nic nie pasuje do „xyzxyz”.");
    host.remove();
  });

  it("an empty library still lets you search the catalog", async () => {
    const { host } = await mount([]);
    expect(host.textContent).toContain("Biblioteka jest pusta");
    await type(host.querySelector<HTMLInputElement>('input[type="search"]')!, "deska");
    expect(Array.from(host.querySelectorAll("h4")).map((h) => h.textContent)).toEqual(["Katalog aplikacji"]);
    host.remove();
  });
});

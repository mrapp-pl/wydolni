// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { parseExerciseList } from "@wydolni/core/strength-library";
import type { StrengthPrescription } from "@wydolni/core";
import { describe, expect, it, vi } from "vitest";
import { exerciseSuggestions } from "./StrengthEditor";
import { StrengthRow, type RowPatch } from "./StrengthRow";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const library = parseExerciseList("SL RDL\thttps://youtu.be/a\tTył uda\nMój skip\thttps://youtu.be/s").map((e, i) => ({ ...e, id: `l${i}` }));

describe("exerciseSuggestions", () => {
  it("puts the own library first and skips catalog entries it already covers", () => {
    const list = exerciseSuggestions("sl rdl", library, []);
    expect(list[0]).toMatchObject({ name: "SL RDL", catalogKey: "single-leg-rdl", videoUrl: "https://youtu.be/a", detail: "Tył uda" });
    expect(list.filter((s) => s.catalogKey === "single-leg-rdl")).toHaveLength(1);
    expect(list.length).toBeGreaterThan(1);
  });

  it("offers names already used in plans and catalog names with the library video", () => {
    expect(exerciseSuggestions("wymyśl", library, ["Wymyślone ćwiczenie"]).map((s) => s.name)).toEqual(["Wymyślone ćwiczenie"]);
    const fromCatalog = exerciseSuggestions("rumuński martwy jednej", library, []);
    expect(fromCatalog[0]).toMatchObject({ catalogKey: "single-leg-rdl", videoUrl: "https://youtu.be/a" });
  });
});

const rx: StrengthPrescription = {
  id: "p1", sessionId: "s1", position: 1, exercise: "", catalogKey: null, repsText: "", sets: null, rir: "", tempo: "",
  restText: "", loadText: "", coachComment: "", videoUrl: "", optional: false,
};

describe("StrengthRow suggestions", () => {
  it("shows suggestions while typing and picking one saves the name, catalog key and video", async () => {
    const onPatch = vi.fn<(id: string, patch: RowPatch) => void>();
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => {
      createRoot(host).render(
        <ul data-grid>
          <StrengthRow rx={rx} index={0} last suggest={(q) => exerciseSuggestions(q, library, [])} onPatch={onPatch} onPaste={() => {}} onMove={() => {}} onRemove={() => {}} />
        </ul>,
      );
    });
    const input = host.querySelector<HTMLInputElement>('input[data-field="exercise"]')!;
    await act(async () => {
      input.focus();
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
      setter.call(input, "sl rdl");
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const group = host.querySelector('[role="group"]');
    expect(group?.getAttribute("aria-label")).toBe("Podpowiedzi ćwiczeń");
    const first = group!.querySelector("button")!;
    expect(first.textContent).toContain("SL RDL");
    expect(first.textContent).toContain("z filmem");
    await act(async () => first.click());
    expect(onPatch).toHaveBeenCalledWith("p1", { exercise: "SL RDL", catalog_key: "single-leg-rdl", video_url: "https://youtu.be/a" });
    expect(host.querySelector('[role="group"]')).toBeNull();
    expect(host.querySelector<HTMLInputElement>('input[data-field="videoUrl"]')!.value).toBe("https://youtu.be/a");
    host.remove();
  });
});

describe("StrengthRow keyboard", () => {
  async function mount(onMove: (id: string, d: -1 | 1) => void) {
    const host = document.createElement("div");
    document.body.append(host);
    const none = () => [];
    await act(async () => {
      createRoot(host).render(
        <ul data-grid>
          {["p1", "p2"].map((id, i) => (
            <StrengthRow key={id} rx={{ ...rx, id }} index={i} last={i === 1} suggest={none} onPatch={() => {}} onPaste={() => {}} onMove={onMove} onRemove={() => {}} />
          ))}
        </ul>,
      );
    });
    return host;
  }
  const press = (el: Element, init: KeyboardEventInit) =>
    act(async () => {
      el.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }));
    });

  it("moves between cells with Enter and the arrow keys", async () => {
    const host = await mount(() => {});
    const cell = (row: number, field: string) => host.querySelectorAll("li")[row]!.querySelector<HTMLInputElement>(`input[data-field="${field}"]`)!;
    cell(0, "repsText").focus();
    await press(cell(0, "repsText"), { key: "Enter" });
    expect(document.activeElement).toBe(cell(1, "repsText"));
    await press(cell(1, "repsText"), { key: "ArrowUp" });
    expect(document.activeElement).toBe(cell(0, "repsText"));
    await press(cell(0, "repsText"), { key: "ArrowRight" });
    expect(document.activeElement).toBe(cell(0, "sets"));
    await press(cell(0, "sets"), { key: "ArrowLeft" });
    expect(document.activeElement).toBe(cell(0, "repsText"));
    host.remove();
  });

  it("moves the row with Alt+Arrow and not past the ends", async () => {
    const onMove = vi.fn<(id: string, d: -1 | 1) => void>();
    const host = await mount(onMove);
    const first = host.querySelector<HTMLInputElement>('input[data-field="loadText"]')!;
    await press(first, { key: "ArrowUp", altKey: true });
    expect(onMove).not.toHaveBeenCalled();
    await press(first, { key: "ArrowDown", altKey: true });
    expect(onMove).toHaveBeenCalledWith("p1", 1);
    host.remove();
  });
});

describe("StrengthRow disclosure on a phone", () => {
  it("folds comment and video behind a button that reports its state", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => {
      createRoot(host).render(
        <ul data-grid>
          <StrengthRow rx={{ ...rx, coachComment: "Pauza" }} index={0} last suggest={() => []} onPatch={() => {}} onPaste={() => {}} onMove={() => {}} onRemove={() => {}} />
        </ul>,
      );
    });
    const toggle = Array.from(host.querySelectorAll("button")).find((b) => b.textContent?.includes("Komentarz i film"))!;
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(toggle.textContent).toContain("uzupełnione");
    const field = host.querySelector<HTMLInputElement>('input[data-field="coachComment"]')!;
    expect(field.closest("div")!.className).toContain("max-lg:hidden");
    await act(async () => { toggle.click(); });
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(field.closest("div")!.className).not.toContain("max-lg:hidden");
    host.remove();
  });
});

describe("StrengthRow duplicate", () => {
  it("shows a Duplikuj button only when a handler is given and calls it with the row id", async () => {
    const onDuplicate = vi.fn<(id: string) => void>();
    const host = document.createElement("div");
    document.body.append(host);
    await act(async () => {
      createRoot(host).render(
        <ul data-grid>
          <StrengthRow rx={{ ...rx, exercise: "Hip thrust" }} index={0} last suggest={() => []} onPatch={() => {}} onPaste={() => {}} onMove={() => {}} onRemove={() => {}} onDuplicate={onDuplicate} />
        </ul>,
      );
    });
    const btn = [...host.querySelectorAll("button")].find((b) => b.textContent === "Duplikuj");
    expect(btn).toBeDefined();
    await act(async () => btn!.click());
    expect(onDuplicate).toHaveBeenCalledWith("p1");
  });
});

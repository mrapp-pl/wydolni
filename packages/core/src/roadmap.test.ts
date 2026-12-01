import { describe, expect, it } from "vitest";
import { roadmapColumns, roadmapIssueUrl, validateRoadmap, type RoadmapItem } from "./roadmap";
import { ROADMAP } from "./roadmap.data";

const item = (over: Partial<RoadmapItem> = {}): RoadmapItem => ({ id: "pozycja", status: "planned", title: "Tytuł", summary: "Skutek dla biegacza.", ...over });

describe("validateRoadmap", () => {
  it("dane wysyłane na stronę są poprawne", () => {
    expect(validateRoadmap(ROADMAP)).toEqual([]);
  });

  it("wykrywa duplikat id, zły slug i nieznany status", () => {
    const errors = validateRoadmap([item(), item(), item({ id: "Zły Id" }), item({ id: "x", status: "soon" as never })]);
    expect(errors.some((e) => e.includes("duplikat"))).toBe(true);
    expect(errors.some((e) => e.includes("slugiem"))).toBe(true);
    expect(errors.some((e) => e.includes("nieznany status"))).toBe(true);
  });

  it("wykrywa puste teksty", () => {
    expect(validateRoadmap([item({ title: " ", summary: "" })])).toHaveLength(2);
  });

  it.each([
    ["Zgłoszenie #74 jest w toku.", "numer"],
    ["Pisz na jan@example.com.", "e-mail"],
    ["Gotowe w grudniu.", "termin"],
    ["Do końca roku wszystko.", "termin"],
    ["To będzie za darmo.", "obietnica"],
  ])("odrzuca: %s", (summary, label) => {
    const errors = validateRoadmap([item({ summary })]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain(label);
  });

  it("pusta lista jest poprawna", () => {
    expect(validateRoadmap([])).toEqual([]);
  });
});

describe("roadmapColumns", () => {
  it("zawsze cztery kolumny w stałej kolejności, z zachowaniem kolejności pozycji", () => {
    const cols = roadmapColumns([item({ id: "a", status: "done" }), item({ id: "b", status: "idea" }), item({ id: "c", status: "done" })]);
    expect(cols.map((c) => c.status)).toEqual(["idea", "planned", "doing", "done"]);
    expect(cols[3]?.items.map((i) => i.id)).toEqual(["a", "c"]);
    expect(cols[1]?.items).toEqual([]);
  });
});

describe("zgłoszenie przy pozycji", () => {
  it("buduje link do zgłoszenia albo zwraca null", () => {
    expect(roadmapIssueUrl(item({ issue: 74 }))).toBe("https://github.com/mrapp-pl/wydolni/issues/74");
    expect(roadmapIssueUrl(item())).toBeNull();
  });

  it("odrzuca numer niebędący dodatnią liczbą całkowitą", () => {
    for (const issue of [0, -1, 1.5, Number.NaN]) {
      expect(validateRoadmap([item({ issue })]).some((e) => e.includes("zgłoszenie"))).toBe(true);
    }
    expect(validateRoadmap([item({ issue: 12 })])).toEqual([]);
  });
});

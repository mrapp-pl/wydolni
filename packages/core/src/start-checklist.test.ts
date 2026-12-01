import { describe, expect, it } from "vitest";
import { currentChecklistPhase, startChecklist, START_CHECKLIST_PHASES } from "./start-checklist";

const ids = (km: number, c?: "cool" | "normal" | "hot") => startChecklist(km, c).map((i) => i.id);

describe("startChecklist", () => {
  it("ma unikalne id i faza w kolejności T-7 → T-1 → dzień", () => {
    const items = startChecklist(42.195, "normal");
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
    const order = items.map((i) => START_CHECKLIST_PHASES.indexOf(i.phase));
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("każda faza ma pozycje dla każdego dystansu i warunków", () => {
    for (const km of [5, 10, 21.0975, 42.195]) {
      for (const c of ["cool", "normal", "hot"] as const) {
        for (const p of START_CHECKLIST_PHASES) expect(startChecklist(km, c).some((i) => i.phase === p)).toBe(true);
      }
    }
  });

  it("żele i środek na otarcia tylko od 15 km", () => {
    expect(ids(10)).not.toContain("gels-pocket");
    expect(ids(10)).not.toContain("anti-chafe");
    expect(ids(21.0975)).toContain("gels-pocket");
    expect(ids(21.0975)).toContain("anti-chafe");
  });

  it("chłód i upał dodają własne pozycje, normalne warunki żadnych", () => {
    expect(ids(10, "cool")).toEqual(expect.arrayContaining(["foil", "gloves", "throwaway-layer"]));
    expect(ids(10, "hot")).toEqual(expect.arrayContaining(["sunscreen", "extra-water", "cap-sun"]));
    expect(ids(10, "normal")).not.toContain("foil");
    expect(ids(10, "normal")).not.toContain("sunscreen");
    expect(ids(10, "hot")).not.toContain("gloves");
  });

  it("niepoprawny dystans nie psuje listy", () => {
    expect(ids(Number.NaN)).toEqual(ids(0));
    expect(ids(-5)).toEqual(ids(0));
  });
});

describe("currentChecklistPhase", () => {
  it("mapuje dni do startu na fazę", () => {
    expect(currentChecklistPhase(30)).toBe("t7");
    expect(currentChecklistPhase(2)).toBe("t7");
    expect(currentChecklistPhase(1)).toBe("t1");
    expect(currentChecklistPhase(0)).toBe("day");
  });
  it("brak daty, przeszłość i śmieci → null", () => {
    expect(currentChecklistPhase(null)).toBeNull();
    expect(currentChecklistPhase(-1)).toBeNull();
    expect(currentChecklistPhase(Number.NaN)).toBeNull();
    expect(currentChecklistPhase(1.5)).toBeNull();
  });
});

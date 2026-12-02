import { describe, expect, it } from "vitest";
import { progressionRange, PROGRESSION_NOTE } from "./rules";

describe("progressionRange", () => {
  it("brak danych lub same zera → null", () => {
    expect(progressionRange([])).toBeNull();
    expect(progressionRange([0, 0, 0])).toBeNull();
    expect(progressionRange([10, -1])).toBeNull();
    expect(progressionRange([10, Number.NaN])).toBeNull();
  });
  it("pojedynczy tydzień: utrzymaj do +10%", () => {
    const r = progressionRange([30])!;
    expect(r.kind).toBe("build");
    expect(r.minKm).toBe(30);
    expect(r.maxKm).toBe(33);
    expect(r.note).toBe(PROGRESSION_NOTE);
  });
  it("mały kilometraż: co najmniej +1 km", () => {
    expect(progressionRange([5])!.maxKm).toBe(6);
  });
  it("wejście 2–4 tygodnie ze spokojnym wzrostem nadal budowanie", () => {
    expect(progressionRange([20, 22])!.kind).toBe("build");
    expect(progressionRange([20, 22, 24])!.kind).toBe("build");
  });
  it("skok >10% → utrzymaj", () => {
    const r = progressionRange([20, 25])!;
    expect(r.kind).toBe("hold");
    expect(r.maxKm).toBe(25);
    expect(r.minKm).toBe(22.5);
  });
  it("3 wzrosty z rzędu → tydzień regeneracyjny −20%", () => {
    const r = progressionRange([20, 22, 24, 26])!;
    expect(r.kind).toBe("recovery");
    expect(r.minKm).toBe(20.8);
    expect(r.maxKm).toBe(20.8);
  });
  it("tydzień zerowy w środku nie psuje serii, a na końcu to przerwa", () => {
    expect(progressionRange([0, 20])!.kind).toBe("build");
    const r1 = progressionRange([30, 0])!;
    expect(r1.kind).toBe("return");
    expect(r1.maxKm).toBe(30);
    expect(progressionRange([30, 0, 0])!.maxKm).toBe(24);
    expect(progressionRange([30, 0, 0, 0, 0])!.maxKm).toBe(18);
  });
  it("powrót po przerwie: minimum poniżej maksimum", () => {
    const r = progressionRange([40, 0, 0])!;
    expect(r.minKm).toBeLessThan(r.maxKm);
    expect(r.reason).toContain("Przerwa");
  });
  it("pluralizes the rise count in the recovery reason (3 and 5 weeks)", () => {
    expect(progressionRange([20, 22, 24, 26])!.reason).toContain("3 tygodnie wzrostu");
    expect(progressionRange([20, 22, 24, 26, 28, 30])!.reason).toContain("5 tygodni wzrostu");
  });
  it("pluralizes the break length (1, 2 and 5 weeks)", () => {
    expect(progressionRange([30, 0])!.reason).toContain("1 tydzień bez");
    expect(progressionRange([30, 0, 0])!.reason).toContain("2 tygodnie bez");
    expect(progressionRange([30, 0, 0, 0, 0, 0])!.reason).toContain("5 tygodni bez");
  });
});

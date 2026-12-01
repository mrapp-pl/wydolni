import { describe, expect, it } from "vitest";
import { personalExponent } from "./personal-exponent";

// 5 km w 25:00 i 10 km liczone z k, żeby wynik był znany z góry
const t = (k: number) => 1500 * Math.pow(2, k);

describe("personalExponent", () => {
  it("recovers the exponent used to generate the second result", () => {
    const r = personalExponent({ km: 5, seconds: 1500 }, { km: 10, seconds: t(1.06) })!;
    expect(r.exponent).toBeCloseTo(1.06, 9);
    expect(r.profile).toBe("typical");
    const m = r.rows.find((x) => x.id === "marathon")!;
    expect(m.personalSeconds).toBeCloseTo(m.standardSeconds, 6);
  });
  it("is order-independent and predicts from the longer result", () => {
    const a = personalExponent({ km: 10, seconds: t(1.03) }, { km: 5, seconds: 1500 })!;
    const b = personalExponent({ km: 5, seconds: 1500 }, { km: 10, seconds: t(1.03) })!;
    expect(a).toEqual(b);
    expect(a.profile).toBe("endurance");
    const tenK = a.rows.find((x) => x.id === "10k")!;
    expect(tenK.personalSeconds).toBeCloseTo(t(1.03), 6);
    const marathon = a.rows.find((x) => x.id === "marathon")!;
    expect(marathon.personalSeconds).toBeLessThan(marathon.standardSeconds);
  });
  it("classifies a speed-type profile", () => {
    expect(personalExponent({ km: 5, seconds: 1500 }, { km: 10, seconds: t(1.1) })!.profile).toBe("speed");
  });
  it("stays typical just inside the boundaries for the typical profile", () => {
    expect(personalExponent({ km: 5, seconds: 1500 }, { km: 10, seconds: t(1.041) })!.profile).toBe("typical");
    expect(personalExponent({ km: 5, seconds: 1500 }, { km: 10, seconds: t(1.079) })!.profile).toBe("typical");
  });
  it("rejects distances that are too close or equal", () => {
    expect(personalExponent({ km: 5, seconds: 1500 }, { km: 5, seconds: 1600 })).toBeNull();
    expect(personalExponent({ km: 5, seconds: 1500 }, { km: 7, seconds: 2200 })).toBeNull();
  });
  it("rejects implausible exponents (longer race faster, or far too slow)", () => {
    expect(personalExponent({ km: 5, seconds: 1500 }, { km: 10, seconds: 2800 })).toBeNull();
    expect(personalExponent({ km: 5, seconds: 1500 }, { km: 10, seconds: 4000 })).toBeNull();
  });
  it("rejects non-positive or non-finite input", () => {
    expect(personalExponent({ km: 0, seconds: 1500 }, { km: 10, seconds: 3200 })).toBeNull();
    expect(personalExponent({ km: 5, seconds: NaN }, { km: 10, seconds: 3200 })).toBeNull();
    expect(personalExponent({ km: 5, seconds: 1500 }, { km: 10, seconds: -1 })).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { sanitizeSampleValues } from "./activity-model";

describe("sanitizeSampleValues — kadencja, moc, prędkość (#1022)", () => {
  it("usuwa wartości-wartowniki i zostawia sensowne", () => {
    const bad = { cad: 65535, pow: 65535, spd: 400, hr: 150 };
    sanitizeSampleValues(bad);
    expect(bad).toEqual({ hr: 150 });
    const ok = { cad: 180, pow: 320, spd: 4.2 };
    sanitizeSampleValues(ok);
    expect(ok).toEqual({ cad: 180, pow: 320, spd: 4.2 });
  });
});

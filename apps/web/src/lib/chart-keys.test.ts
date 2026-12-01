import { describe, expect, it } from "vitest";
import { nextChartIndex } from "./chart-keys";

describe("nextChartIndex", () => {
  it("strzałki zaczynają od brzegów i nie wychodzą poza zakres", () => {
    expect(nextChartIndex("ArrowRight", null, 10)).toBe(0);
    expect(nextChartIndex("ArrowLeft", null, 10)).toBe(9);
    expect(nextChartIndex("ArrowRight", 9, 10)).toBe(9);
    expect(nextChartIndex("ArrowLeft", 0, 10)).toBe(0);
    expect(nextChartIndex("ArrowRight", 3, 10)).toBe(4);
  });
  it("krok strzałki jest konfigurowalny", () => {
    expect(nextChartIndex("ArrowRight", 10, 200, 4)).toBe(14);
    expect(nextChartIndex("ArrowLeft", null, 200, 4)).toBe(199);
  });
  it("Home/End skaczą na początek i koniec", () => {
    expect(nextChartIndex("Home", 5, 90)).toBe(0);
    expect(nextChartIndex("End", 5, 90)).toBe(89);
  });
  it("PageUp/PageDown skaczą o ok. 10% serii", () => {
    expect(nextChartIndex("PageDown", 10, 90)).toBe(19);
    expect(nextChartIndex("PageUp", 10, 90)).toBe(1);
    expect(nextChartIndex("PageDown", 85, 90)).toBe(89);
    expect(nextChartIndex("PageDown", null, 90)).toBe(0);
  });
  it("Esc chowa odczyt, inne klawisze są ignorowane, pusta seria nic nie robi", () => {
    expect(nextChartIndex("Escape", 3, 10)).toBeNull();
    expect(nextChartIndex("a", 3, 10)).toBeUndefined();
    expect(nextChartIndex("Home", null, 0)).toBeUndefined();
  });
});

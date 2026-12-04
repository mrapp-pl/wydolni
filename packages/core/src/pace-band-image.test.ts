import { describe, expect, it } from "vitest";
import { paceBandImageName } from "./pace-band-image";

describe("paceBandImageName", () => {
  it("names the file from goal pace and distance", () => {
    expect(paceBandImageName("10k", 2850, 10)).toBe("tempo-4-45-10km.png");
    expect(paceBandImageName("hm", 6300, 21.0975)).toBe("tempo-4-59-polmaraton.png");
    expect(paceBandImageName("marathon", 14400, 42.195)).toBe("tempo-5-41-maraton.png");
    expect(paceBandImageName("5k", 1500, 5)).toBe("tempo-5-00-5km.png");
  });
  it("returns null for unknown distance or bad time", () => {
    expect(paceBandImageName("ultra", 3000, 10)).toBeNull();
    expect(paceBandImageName("10k", 0, 10)).toBeNull();
    expect(paceBandImageName("10k", 3000, 0)).toBeNull();
  });
});

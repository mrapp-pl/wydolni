import { describe, expect, it } from "vitest";
import { tp } from "./index";

describe("plan 'saved' confirmations", () => {
  it("run-walk: trening / treningi / treningów", () => {
    const say = (n: number) => tp("plan.runWalk.saved", n, { date: "2026-12-07" });
    expect(say(1)).toBe("Zapisano 1 trening. Pierwszy: 2026-12-07.");
    expect(say(3)).toBe("Zapisano 3 treningi. Pierwszy: 2026-12-07.");
    expect(say(22)).toBe("Zapisano 22 treningi. Pierwszy: 2026-12-07.");
    expect(say(5)).toBe("Zapisano 5 treningów. Pierwszy: 2026-12-07.");
  });
  it("generator: dzień / dni planu", () => {
    expect(tp("plan.generator.saved", 1)).toBe("Zapisano 1 dzień planu.");
    expect(tp("plan.generator.saved", 3)).toBe("Zapisano 3 dni planu.");
    expect(tp("plan.generator.saved", 22)).toBe("Zapisano 22 dni planu.");
    expect(tp("plan.generator.saved", 5)).toBe("Zapisano 5 dni planu.");
  });
});

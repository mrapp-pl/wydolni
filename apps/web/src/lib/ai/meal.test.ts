import "server-only";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const searchOff = vi.fn();
vi.mock("@/lib/off-server", () => ({ searchOff: (...args: unknown[]) => searchOff(...args) }));

import type { AiGateOpen } from "@wydolni/assistant/gate";
import type { MealRequest } from "@wydolni/assistant/meal";
import { recognizeMeal } from "./meal";

const gate: AiGateOpen = {
  enabled: true,
  provider: "fake",
  model: "claude-sonnet-5-5",
  effort: "low",
  monthlyCapPln: 50,
  usdPln: 4,
};

const request: MealRequest = {
  requestKey: "7b0e4c1e-6f0a-4a3e-9a58-3f6b6f0c1d11",
  description: "owsianka z bananem",
  images: [],
  ownFoods: [],
};

describe("recognizeMeal (provider=fake)", () => {
  beforeEach(() => searchOff.mockReset());

  it("returns a fixed proposal without calling the AI provider", async () => {
    searchOff.mockResolvedValue({ ok: true, products: [] });
    const outcome = await recognizeMeal({ gate, request, signal: new AbortController().signal });
    expect(outcome.error).toBeNull();
    expect(outcome.model).toBeNull();
    expect(outcome.usage).toEqual({ inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 });
    expect(outcome.proposal).not.toBeNull();
    expect(outcome.offUnavailable).toBe(false);
  });

  it("flags Open Food Facts as unavailable when every search fails", async () => {
    searchOff.mockResolvedValue({ ok: false, reason: "rate_limited" });
    const outcome = await recognizeMeal({ gate, request, signal: new AbortController().signal });
    expect(outcome.error).toBeNull();
    expect(outcome.offUnavailable).toBe(true);
    expect(outcome.proposal).not.toBeNull();
  });

  it("passes the abort signal to the search", async () => {
    searchOff.mockResolvedValue({ ok: true, products: [] });
    const signal = new AbortController().signal;
    await recognizeMeal({ gate, request, signal });
    expect(searchOff).toHaveBeenCalled();
    for (const call of searchOff.mock.calls) expect(call[1]).toBe(signal);
  });
});

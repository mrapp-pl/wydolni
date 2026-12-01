import "server-only";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import Anthropic from "@anthropic-ai/sdk";
import type { AiGateOpen } from "@wydolni/assistant/gate";
import type { ChatEvent, ChatRequest } from "@wydolni/assistant/protocol";
import { errorCode, logFailure, runChat } from "./chat";

const headers = new Headers();

describe("errorCode", () => {
  it("maps provider timeouts and overload to retryable codes", () => {
    expect(errorCode(new Anthropic.APIConnectionTimeoutError())).toBe("AI_TIMEOUT");
    expect(errorCode(new Anthropic.RateLimitError(429, undefined, "x", headers))).toBe("AI_BUSY");
    expect(errorCode(new Anthropic.InternalServerError(500, undefined, "x", headers))).toBe("AI_BUSY");
  });

  it("falls back to AI_FAILED for anything else", () => {
    expect(errorCode(new Error("boom"))).toBe("AI_FAILED");
    expect(errorCode(new Anthropic.BadRequestError(400, undefined, "x", headers))).toBe("AI_FAILED");
    expect(errorCode("string")).toBe("AI_FAILED");
  });
});

describe("logFailure", () => {
  afterEach(() => vi.restoreAllMocks());

  it("logs only the error kind and status, never the provider message", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    logFailure(new Anthropic.BadRequestError(400, undefined, "SECRET user said: jan@example.com", headers));
    expect(spy).toHaveBeenCalledTimes(1);
    const serialized = JSON.stringify(spy.mock.calls[0]);
    expect(serialized).not.toContain("jan@example.com");
    expect(serialized).toContain("400");
  });

  it("handles non-Error values", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    logFailure("oops");
    expect(spy.mock.calls[0]?.[1]).toEqual({ kind: "string", status: undefined });
  });
});

describe("runChat with the fake provider", () => {
  it("streams a canned answer computed by the pace tool, without calling the provider", async () => {
    vi.useFakeTimers();
    const events: ChatEvent[] = [];
    const request = { requestKey: "00000000-0000-4000-8000-000000000000", mode: "assistant", context: "", instructions: null, messages: [{ role: "user", content: "hej" }] } as ChatRequest;
    const gate = { provider: "fake" } as unknown as AiGateOpen;
    const run = runChat({ gate, request, emit: (event) => events.push(event), signal: new AbortController().signal });
    await vi.runAllTimersAsync();
    const outcome = await run;
    vi.useRealTimers();

    expect(outcome).toEqual({ error: null, model: null, usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 } });
    expect(events[0]).toEqual({ type: "tool", name: "tempa_treningowe" });
    const text = events.filter((e) => e.type === "text").map((e) => (e as { text: string }).text).join("");
    expect(text).toMatch(/odpowiedź testowa/);
    expect(text).toMatch(/\d+:\d{2} min\/km/);
  });
});

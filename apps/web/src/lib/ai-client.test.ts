import { afterEach, describe, expect, it, vi } from "vitest";
import type { ChatRequest } from "@wydolni/assistant/protocol";
import type { MealRequest } from "@wydolni/assistant/meal";
import { recognizeMeal, streamChat, type ClientEvent } from "./ai-client";

const request = { requestKey: "00000000-0000-4000-8000-000000000000", mode: "assistant", context: "", instructions: null, messages: [{ role: "user", content: "Cześć" }] } as ChatRequest;

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Odpowiedź strumieniowa złożona z podanych kawałków tekstu (granice kawałków mogą dzielić linie). */
function streamResponse(chunks: string[], init: ResponseInit = { status: 200 }) {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(body, init);
}

async function collect(signal = new AbortController().signal): Promise<ClientEvent[]> {
  const events: ClientEvent[] = [];
  for await (const event of streamChat(request, signal)) events.push(event);
  return events;
}

describe("streamChat", () => {
  it("wysyła żądanie JSON do /api/ai/chat z ciasteczkami tej samej domeny", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(streamResponse([]));
    vi.stubGlobal("fetch", fetchImpl);
    await collect();
    const [url, init] = fetchImpl.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/ai/chat");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("same-origin");
    expect(JSON.parse(init.body as string)).toEqual(request);
  });

  it("składa zdarzenia z linii podzielonych między kawałkami strumienia", async () => {
    const lines = [
      JSON.stringify({ type: "text", text: "Hej" }),
      JSON.stringify({ type: "tool", name: "pace" }),
      JSON.stringify({ type: "done", budget: { spentPln: 1, capPln: 10 } }),
    ].join("\n");
    const cut = 10;
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(streamResponse([lines.slice(0, cut), lines.slice(cut) + "\n"])));
    const events = await collect();
    expect(events.map((e) => e.type)).toEqual(["text", "tool", "done"]);
    expect(events[0]).toEqual({ type: "text", text: "Hej" });
  });

  it("pomija puste linie, zepsuty JSON i zdarzenia spoza umowy", async () => {
    const body = ["", "to nie json", JSON.stringify({ type: "nieznane" }), JSON.stringify({ type: "text", text: "ok" }), ""].join("\n");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(streamResponse([body])));
    expect(await collect()).toEqual([{ type: "text", text: "ok" }]);
  });

  it("brak sieci to zdarzenie błędu „network”", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    expect(await collect()).toEqual([{ type: "error", code: "network" }]);
  });

  it("przerwanie przez użytkownika nie pokazuje błędu", async () => {
    const controller = new AbortController();
    controller.abort();
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new DOMException("aborted", "AbortError")));
    expect(await collect(controller.signal)).toEqual([]);
  });

  it("odpowiedź HTTP z kodem z umowy przekazuje ten kod", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: "AI_FAILED" }, { status: 502 })));
    expect(await collect()).toEqual([{ type: "error", code: "AI_FAILED" }]);
    const { AI_ERROR_CODES } = await import("@wydolni/assistant/protocol");
    const known = AI_ERROR_CODES[0];
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: known }, { status: 429 })));
    expect(await collect()).toEqual([{ type: "error", code: known }]);
  });

  it("nieznany kod albo ciało inne niż JSON daje AI_FAILED", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: "cos-nowego" }, { status: 500 })));
    expect(await collect()).toEqual([{ type: "error", code: "AI_FAILED" }]);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>", { status: 500 })));
    expect(await collect()).toEqual([{ type: "error", code: "AI_FAILED" }]);
  });
});

describe("recognizeMeal", () => {
  const mealRequest = { description: "owsianka" } as unknown as MealRequest;
  const signal = new AbortController().signal;

  it("brak sieci to kod „network”", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
    expect(await recognizeMeal(mealRequest, signal)).toEqual({ ok: false, code: "network" });
  });

  it("błąd HTTP z nieznanym kodem to AI_FAILED", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: "x" }, { status: 500 })));
    expect(await recognizeMeal(mealRequest, signal)).toEqual({ ok: false, code: "AI_FAILED" });
  });

  it("błąd HTTP ze znanym kodem przekazuje kod", async () => {
    const { AI_ERROR_CODES } = await import("@wydolni/assistant/protocol");
    const known = AI_ERROR_CODES[0];
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ error: known }, { status: 429 })));
    expect(await recognizeMeal(mealRequest, signal)).toEqual({ ok: false, code: known });
  });

  it("poprawna odpowiedź HTTP, ale zły kształt danych, to AI_FAILED", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ proposal: 1 })));
    expect(await recognizeMeal(mealRequest, signal)).toEqual({ ok: false, code: "AI_FAILED" });
  });

  it("wysyła żądanie na /api/ai/meal", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(Response.json({}, { status: 500 }));
    vi.stubGlobal("fetch", fetchImpl);
    await recognizeMeal(mealRequest, signal);
    expect(fetchImpl.mock.calls[0]?.[0]).toBe("/api/ai/meal");
  });
});

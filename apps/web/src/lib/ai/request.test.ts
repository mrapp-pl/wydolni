import "server-only";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

vi.mock("server-only", () => ({}));
const aiAccess = vi.fn();
vi.mock("./access", () => ({ aiAccess: (...args: unknown[]) => aiAccess(...args) }));

import { LedgerError, type Ledger } from "./ledger";
import { openAiRequest, refuseAi, settleAiRequest } from "./request";

const schema = z.object({ requestKey: z.string() });

function makeLedger(overrides: Partial<Ledger> = {}) {
  return {
    reserve: vi.fn().mockResolvedValue("reserved"),
    spentPln: vi.fn().mockResolvedValue(1),
    settle: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  } as unknown as Ledger & { reserve: ReturnType<typeof vi.fn>; spentPln: ReturnType<typeof vi.fn>; settle: ReturnType<typeof vi.fn> };
}

const gate = { enabled: true, usdPln: 4, monthlyCapPln: 10 };

function open(ledger: Ledger) {
  aiAccess.mockResolvedValue({ ok: true, gate, ledger });
}

const post = (body: string, headers: Record<string, string> = {}) =>
  new Request("https://wydolni.test/api/ai/chat", { method: "POST", body, headers });

async function code(response: Response) {
  return { status: response.status, error: ((await response.json()) as { error: string }).error };
}

beforeEach(() => {
  aiAccess.mockReset();
});

describe("refuseAi", () => {
  it("mapuje kod na status HTTP i wyłącza cache", async () => {
    const response = refuseAi("AI_BUDGET");
    expect(response.status).toBe(429);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ error: "AI_BUDGET" });
    expect(refuseAi("FORBIDDEN").status).toBe(403);
    expect(refuseAi("TOO_BIG").status).toBe(413);
  });
});

describe("openAiRequest", () => {
  it("odrzuca żądanie z obcej strony, zanim sprawdzi uprawnienia", async () => {
    const result = await openAiRequest(post("{}", { origin: "https://evil.test" }), schema);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(await code(result.response)).toEqual({ status: 403, error: "FORBIDDEN" });
    expect(aiAccess).not.toHaveBeenCalled();
  });

  it("odrzuca niepoprawny nagłówek Origin", async () => {
    const result = await openAiRequest(post("{}", { origin: "nie-url" }), schema);
    expect(result.ok).toBe(false);
    expect(aiAccess).not.toHaveBeenCalled();
  });

  it("przepuszcza Origin zgodny z hostem", async () => {
    const ledger = makeLedger();
    open(ledger);
    const result = await openAiRequest(post('{"requestKey":"k"}', { origin: "https://wydolni.test" }), schema);
    expect(result.ok).toBe(true);
  });

  it("przekazuje odmowę bramki i wymaga zgody", async () => {
    aiAccess.mockResolvedValue({ ok: false, visible: false, code: "FORBIDDEN", missing: null });
    const result = await openAiRequest(post('{"requestKey":"k"}'), schema);
    expect(aiAccess).toHaveBeenCalledWith({ requireConsent: true });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(await code(result.response)).toEqual({ status: 403, error: "FORBIDDEN" });
  });

  it("zwraca AI_DISABLED jako 503", async () => {
    aiAccess.mockResolvedValue({ ok: false, visible: true, code: "AI_DISABLED", missing: "provider" });
    const result = await openAiRequest(post('{"requestKey":"k"}'), schema);
    if (!result.ok) expect(await code(result.response)).toEqual({ status: 503, error: "AI_DISABLED" });
  });

  it("odrzuca zbyt duże żądanie (nagłówek) bez dotykania licznika", async () => {
    const ledger = makeLedger();
    open(ledger);
    const result = await openAiRequest(post('{"requestKey":"k"}', { "content-length": "99999999" }), schema);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(await code(result.response)).toEqual({ status: 413, error: "TOO_BIG" });
    expect(ledger.reserve).not.toHaveBeenCalled();
  });

  it("odrzuca niepoprawny JSON i niezgodny kształt jako BAD_REQUEST", async () => {
    const ledger = makeLedger();
    open(ledger);
    for (const body of ["to nie json", '{"requestKey":1}']) {
      const result = await openAiRequest(post(body), schema);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(await code(result.response)).toEqual({ status: 400, error: "BAD_REQUEST" });
    }
    expect(ledger.reserve).not.toHaveBeenCalled();
  });

  it("zwraca DUPLICATE, gdy klucz był już użyty", async () => {
    const ledger = makeLedger({ reserve: vi.fn().mockResolvedValue("duplicate") });
    open(ledger);
    const result = await openAiRequest(post('{"requestKey":"k"}'), schema);
    if (!result.ok) expect(await code(result.response)).toEqual({ status: 409, error: "DUPLICATE" });
    expect(ledger.spentPln).not.toHaveBeenCalled();
  });

  it("po przekroczeniu limitu zamyka rezerwację jako nieudaną i zwraca AI_BUDGET", async () => {
    const ledger = makeLedger({ spentPln: vi.fn().mockResolvedValue(10.01) });
    open(ledger);
    const result = await openAiRequest(post('{"requestKey":"k"}'), schema);
    if (!result.ok) expect(await code(result.response)).toEqual({ status: 429, error: "AI_BUDGET" });
    expect(ledger.settle).toHaveBeenCalledWith("k", "failed", null, expect.anything());
  });

  it("dokładnie na limicie jeszcze przepuszcza", async () => {
    const ledger = makeLedger({ spentPln: vi.fn().mockResolvedValue(10) });
    open(ledger);
    const result = await openAiRequest(post('{"requestKey":"k"}'), schema);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toMatchObject({ body: { requestKey: "k" }, spentPln: 10 });
  });

  it("błąd 42501 z bazy to FORBIDDEN, inny błąd to AI_FAILED (bez licznika nie wołamy AI)", async () => {
    open(makeLedger({ reserve: vi.fn().mockRejectedValue(new LedgerError("42501")) }));
    const forbidden = await openAiRequest(post('{"requestKey":"k"}'), schema);
    if (!forbidden.ok) expect(await code(forbidden.response)).toEqual({ status: 403, error: "FORBIDDEN" });

    open(makeLedger({ reserve: vi.fn().mockRejectedValue(new Error("baza leży")) }));
    const failed = await openAiRequest(post('{"requestKey":"k"}'), schema);
    if (!failed.ok) expect(await code(failed.response)).toEqual({ status: 500, error: "AI_FAILED" });
  });
});

describe("settleAiRequest", () => {
  const usage = { inputTokens: 1, outputTokens: 2, cacheReadTokens: 0, cacheWriteTokens: 0 };
  const opened = (ledger: Ledger) => ({ gate, ledger, body: { requestKey: "k" }, spentPln: 3 }) as never;

  it("rozlicza sukces i zwraca świeży stan budżetu", async () => {
    const ledger = makeLedger({ spentPln: vi.fn().mockResolvedValue(4) });
    const budget = await settleAiRequest(opened(ledger), { error: null, model: "m", usage });
    expect(ledger.settle).toHaveBeenCalledWith("k", "completed", "m", usage);
    expect(budget).toMatchObject({ spentPln: 4, capPln: 10 });
  });

  it("błąd dostawcy oznacza wpis jako failed", async () => {
    const ledger = makeLedger();
    await settleAiRequest(opened(ledger), { error: "AI_FAILED", model: null, usage });
    expect(ledger.settle).toHaveBeenCalledWith("k", "failed", null, usage);
  });

  it("gdy rozliczenie się nie uda, zwraca budżet sprzed żądania i nie loguje danych", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const ledger = makeLedger({ settle: vi.fn().mockRejectedValue(new LedgerError("XX000")) });
    const budget = await settleAiRequest(opened(ledger), { error: null, model: "m", usage });
    expect(budget).toMatchObject({ spentPln: 3, capPln: 10 });
    expect(spy).toHaveBeenCalledWith("[ai] settle failed", { code: "XX000" });
    spy.mockRestore();
  });
});

import "server-only";
import { describe, expect, it, vi } from "vitest";
import { REQUEST_RESERVE_PLN } from "@wydolni/assistant/cost";
import type { WydolniClient } from "@wydolni/data/supabase";

vi.mock("server-only", () => ({}));

import { LedgerError, memoryLedger, supabaseLedger } from "./ledger";

const USAGE = { inputTokens: 10, outputTokens: 20, cacheReadTokens: 1, cacheWriteTokens: 2 };

describe("memoryLedger", () => {
  it("rezerwacja liczy się jako stała kwota, a duplikat klucza jest odrzucany", async () => {
    const ledger = memoryLedger();
    const key = `k-${Math.random()}`;
    const before = await ledger.spentPln(4);
    expect(await ledger.reserve(key)).toBe("ok");
    expect(await ledger.reserve(key)).toBe("duplicate");
    expect(await ledger.spentPln(4)).toBeCloseTo(before + REQUEST_RESERVE_PLN, 6);
  });

  it("rozliczenie zastępuje rezerwację kosztem tokenów i działa tylko raz", async () => {
    const ledger = memoryLedger();
    const key = `k-${Math.random()}`;
    await ledger.reserve(key);
    const reserved = await ledger.spentPln(4);
    await ledger.settle(key, "failed", null, { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 });
    expect(await ledger.spentPln(4)).toBeCloseTo(reserved - REQUEST_RESERVE_PLN, 6);
    // drugie rozliczenie nie zmienia wiersza już rozliczonego
    await ledger.settle(key, "completed", "unknown-model", USAGE);
    expect(await ledger.spentPln(4)).toBeCloseTo(reserved - REQUEST_RESERVE_PLN, 6);
  });
});

function fakeClient(result: { data?: unknown; error?: { code: string } | null }) {
  const calls: { table: string; op: string; arg?: unknown; filters: [string, unknown][] }[] = [];
  const builder = (table: string, op: string, arg?: unknown) => {
    const call = { table, op, arg, filters: [] as [string, unknown][] };
    calls.push(call);
    const chain: Record<string, unknown> = {
      select: () => chain,
      gte: (column: string, value: unknown) => (call.filters.push([column, value]), chain),
      eq: (column: string, value: unknown) => (call.filters.push([column, value]), chain),
      limit: () => chain,
      then: (resolve: (value: unknown) => unknown) => resolve({ data: result.data ?? null, error: result.error ?? null }),
    };
    return chain;
  };
  const client = {
    from: (table: string) => ({
      select: () => builder(table, "select"),
      insert: (row: unknown) => builder(table, "insert", row),
      update: (row: unknown) => builder(table, "update", row),
    }),
  } as unknown as WydolniClient;
  return { client, calls };
}

describe("supabaseLedger", () => {
  it("reserve: ok, duplicate przy kolizji klucza i LedgerError przy innym błędzie", async () => {
    const ok = fakeClient({});
    expect(await supabaseLedger(ok.client).reserve("a")).toBe("ok");
    expect(ok.calls[0]).toMatchObject({ table: "ai_usage", op: "insert", arg: { request_key: "a" } });

    expect(await supabaseLedger(fakeClient({ error: { code: "23505" } }).client).reserve("a")).toBe("duplicate");
    await expect(supabaseLedger(fakeClient({ error: { code: "42501" } }).client).reserve("a")).rejects.toMatchObject({
      name: "LedgerError",
      code: "42501",
    });
  });

  it("settle: aktualizuje tylko wiersz w statusie „reserved” z danym kluczem", async () => {
    const { client, calls } = fakeClient({});
    await supabaseLedger(client).settle("a", "completed", "m", USAGE);
    expect(calls[0]).toMatchObject({
      op: "update",
      arg: { status: "completed", model: "m", input_tokens: 10, output_tokens: 20, cache_read_tokens: 1, cache_write_tokens: 2 },
    });
    expect(calls[0]?.filters).toEqual([
      ["request_key", "a"],
      ["status", "reserved"],
    ]);
    await expect(supabaseLedger(fakeClient({ error: { code: "x" } }).client).settle("a", "failed", null, USAGE)).rejects.toBeInstanceOf(
      LedgerError,
    );
  });

  it("spentPln: sumuje rezerwacje z bazy i zgłasza błąd odczytu", async () => {
    const row = {
      status: "reserved",
      model: null,
      input_tokens: 0,
      output_tokens: 0,
      cache_read_tokens: 0,
      cache_write_tokens: 0,
      created_at: new Date().toISOString(),
    };
    const { client } = fakeClient({ data: [row, row] });
    expect(await supabaseLedger(client).spentPln(4)).toBeCloseTo(2 * REQUEST_RESERVE_PLN, 6);
    await expect(supabaseLedger(fakeClient({ error: { code: "x" } }).client).spentPln(4)).rejects.toBeInstanceOf(LedgerError);
  });
});

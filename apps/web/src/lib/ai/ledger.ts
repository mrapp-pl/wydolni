import "server-only";
import { billingQueryFrom, monthSpendPln, type TokenUsage, type UsageRow } from "@wydolni/assistant/cost";
import type { WydolniClient } from "@wydolni/data/supabase";

// Licznik zużycia AI (`ai_usage`): rezerwacja przed wywołaniem dostawcy, rozliczenie tokenów po odpowiedzi.
// Zapisy idą sesją zalogowanego administratora (klucz anon + RLS) — baza nie pozwala usunąć wiersza ani poprawić
// go po rozliczeniu, więc limitu nie da się wyzerować z przeglądarki. W błędach nie ma treści rozmów.

export type SettledStatus = "completed" | "failed";

export interface Ledger {
  /** Wydatki bieżącego miesiąca (zł), razem z rezerwacjami w toku. */
  spentPln(usdPln: number): Promise<number>;
  /** Rezerwuje żądanie; `duplicate`, gdy ten sam `requestKey` już był. */
  reserve(requestKey: string): Promise<"ok" | "duplicate">;
  settle(requestKey: string, status: SettledStatus, model: string | null, usage: TokenUsage): Promise<void>;
}

export class LedgerError extends Error {
  constructor(readonly code: string | undefined) {
    super(`ai_usage: ${code ?? "unknown"}`);
    this.name = "LedgerError";
  }
}

export function supabaseLedger(client: WydolniClient): Ledger {
  return {
    async spentPln(usdPln) {
      const { data, error } = await client
        .from("ai_usage")
        .select("status, model, input_tokens, output_tokens, cache_read_tokens, cache_write_tokens, created_at")
        .gte("created_at", billingQueryFrom())
        .limit(10_000);
      if (error) throw new LedgerError(error.code);
      return monthSpendPln(data ?? [], { usdPln });
    },

    async reserve(requestKey) {
      const { error } = await client.from("ai_usage").insert({ request_key: requestKey });
      if (!error) return "ok";
      if (error.code === "23505") return "duplicate";
      throw new LedgerError(error.code);
    },

    async settle(requestKey, status, model, usage) {
      const { error } = await client
        .from("ai_usage")
        .update({
          status,
          model,
          input_tokens: usage.inputTokens,
          output_tokens: usage.outputTokens,
          cache_read_tokens: usage.cacheReadTokens,
          cache_write_tokens: usage.cacheWriteTokens,
        })
        .eq("request_key", requestKey)
        .eq("status", "reserved");
      if (error) throw new LedgerError(error.code);
    },
  };
}

const memoryRows = new Map<string, UsageRow>();

/** Licznik w pamięci procesu — wyłącznie praca lokalna bez kont (znika po restarcie serwera deweloperskiego). */
export function memoryLedger(): Ledger {
  return {
    async spentPln(usdPln) {
      return monthSpendPln([...memoryRows.values()], { usdPln });
    },
    async reserve(requestKey) {
      if (memoryRows.has(requestKey)) return "duplicate";
      memoryRows.set(requestKey, {
        status: "reserved",
        model: null,
        input_tokens: 0,
        output_tokens: 0,
        cache_read_tokens: 0,
        cache_write_tokens: 0,
        created_at: new Date().toISOString(),
      });
      return "ok";
    },
    async settle(requestKey, status, model, usage) {
      const row = memoryRows.get(requestKey);
      if (!row || row.status !== "reserved") return;
      memoryRows.set(requestKey, {
        ...row,
        status,
        model,
        input_tokens: usage.inputTokens,
        output_tokens: usage.outputTokens,
        cache_read_tokens: usage.cacheReadTokens,
        cache_write_tokens: usage.cacheWriteTokens,
      });
    },
  };
}

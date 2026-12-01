// Koszt AI: w bazie leżą tokeny (`ai_usage`), a złotówki liczymy przy odczycie — zmiana cennika albo kursu
// działa wstecz (docs/baza-wiedzy/07-ai.md § 4). Limit miesięczny liczy się w miesiącu kalendarzowym Europe/Warsaw.

import { startOfMonth, todayLocal } from "@wydolni/core/calendar";

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
}

export const NO_USAGE: TokenUsage = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };

interface Price {
  /** USD za milion tokenów */
  input: number;
  output: number;
  cacheRead: number;
}

/**
 * Cennik Anthropic (USD / 1 mln tokenów), stan 2026-11-03. Trzy pierwsze modele wolno wybrać (gate.ts);
 * pozostałe mogą odpowiedzieć zamiast nich, gdy dostawca przełączy żądanie na model zapasowy.
 * Haiku 5.5 liczymy wyższą stawką (prompt > 100 tys. tokenów), żeby limit nigdy nie był zaniżony.
 */
export const MODEL_PRICING_USD_PER_MTOK: Readonly<Record<string, Price>> = {
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1 },
  "claude-haiku-5-5": { input: 0.5, output: 2.5, cacheRead: 0.05 },
  "claude-opus-5": { input: 5, output: 25, cacheRead: 0.5 },
  "claude-opus-4-8": { input: 5, output: 25, cacheRead: 0.5 },
  "claude-sonnet-5": { input: 2, output: 10, cacheRead: 0.2 },
};

/** Model spoza cennika (np. nowy model zapasowy) liczymy najdroższą znaną stawką — limit ma chronić, nie zgadywać. */
const UNKNOWN_MODEL_PRICE: Price = { input: 5, output: 25, cacheRead: 0.5 };

/** Zapis do pamięci podręcznej (5 min) kosztuje 1,25 × stawka wejścia. */
const CACHE_WRITE_FACTOR = 1.25;

export function usageCostUsd(model: string | null | undefined, usage: TokenUsage): number {
  const price = (model ? MODEL_PRICING_USD_PER_MTOK[model] : undefined) ?? UNKNOWN_MODEL_PRICE;
  const tokens = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);
  return (
    (tokens(usage.inputTokens) * price.input +
      tokens(usage.outputTokens) * price.output +
      tokens(usage.cacheReadTokens) * price.cacheRead +
      tokens(usage.cacheWriteTokens) * price.input * CACHE_WRITE_FACTOR) /
    1_000_000
  );
}

/**
 * Model, którym wyceniamy żądanie obsłużone przez kilka modeli (dostawca przełączył je na model zapasowy):
 * najdroższy z nich. W bazie leży jedna nazwa na żądanie, więc wybieramy tę, która nie zaniży kosztu.
 * Model spoza cennika wygrywa zawsze (liczony najwyższą stawką); pusta lista = null.
 */
export function costliestModel(models: readonly (string | null | undefined)[]): string | null {
  const known = models.filter((model): model is string => typeof model === "string" && model !== "");
  if (known.length === 0) return null;
  const price = (model: string) => (MODEL_PRICING_USD_PER_MTOK[model] ?? UNKNOWN_MODEL_PRICE).output;
  const unknown = known.find((model) => !(model in MODEL_PRICING_USD_PER_MTOK));
  return unknown ?? known.reduce((best, model) => (price(model) > price(best) ? model : best));
}

/** Suma zużycia z kilku wywołań (np. rund narzędzi). */
export function addUsage(a: TokenUsage, b: TokenUsage): TokenUsage {
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    cacheReadTokens: a.cacheReadTokens + b.cacheReadTokens,
    cacheWriteTokens: a.cacheWriteTokens + b.cacheWriteTokens,
  };
}

/**
 * Zapas na jedno żądanie w toku albo nierozliczone (zł). Celowo większy niż typowy koszt: najgorszy przypadek to
 * długi kontekst, zrzuty ekranu i kilka rund narzędzi. Bez wolnego zapasu kolejne żądanie się nie zacznie.
 */
export const REQUEST_RESERVE_PLN = 3;

/** Wiersz `ai_usage` w zakresie potrzebnym do liczenia kosztu. */
export interface UsageRow {
  status: string;
  model: string | null;
  input_tokens: number;
  output_tokens: number;
  cache_read_tokens: number;
  cache_write_tokens: number;
  created_at: string;
}

export const rowUsage = (row: UsageRow): TokenUsage => ({
  inputTokens: row.input_tokens,
  outputTokens: row.output_tokens,
  cacheReadTokens: row.cache_read_tokens,
  cacheWriteTokens: row.cache_write_tokens,
});

/** Pierwszy dzień bieżącego miesiąca (Europe/Warsaw) jako "YYYY-MM-DD". */
export function billingMonthStart(now: Date = new Date()): string {
  return startOfMonth(todayLocal(now));
}

/**
 * Najwcześniejsza chwila (UTC), od której trzeba czytać wiersze, żeby objąć cały miesiąc w Warszawie:
 * północ UTC poprzedniego dnia — z zapasem na przesunięcie strefy; dokładne cięcie robi `monthSpendPln`.
 */
export function billingQueryFrom(now: Date = new Date()): string {
  const start = new Date(`${billingMonthStart(now)}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - 1);
  return start.toISOString();
}

/**
 * Wydatki bieżącego miesiąca w zł. Rozliczone wiersze (także nieudane — tokeny mogły zostać zużyte) liczone
 * z tokenów; rezerwacja bez rozliczenia (żądanie w toku albo przerwane) liczy się jak pełny zapas.
 */
export function monthSpendPln(rows: readonly UsageRow[], options: { usdPln: number; now?: Date }): number {
  const monthStart = billingMonthStart(options.now);
  let total = 0;
  for (const row of rows) {
    if (todayLocal(new Date(row.created_at)) < monthStart) continue;
    total += row.status === "reserved" ? REQUEST_RESERVE_PLN : usageCostUsd(row.model, rowUsage(row)) * options.usdPln;
  }
  return total;
}

export interface BudgetStatus {
  /** Czy wolno zacząć kolejne żądanie (zostaje co najmniej pełny zapas). */
  ok: boolean;
  spentPln: number;
  capPln: number;
  remainingPln: number;
}

export function budgetStatus(spentPln: number, capPln: number): BudgetStatus {
  const remainingPln = Math.max(0, capPln - spentPln);
  return { ok: spentPln + REQUEST_RESERVE_PLN <= capPln, spentPln, capPln, remainingPln };
}

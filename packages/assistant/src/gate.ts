// Bramka AI (fail-closed, wzorzec: docs/baza-wiedzy/07-ai.md § 1). Asystent działa tylko, gdy naraz ustawione są:
// dostawca, akceptacja dostawcy przez właściciela, klucz API i miesięczny limit kosztów. Brak któregokolwiek = AI
// wyłączone, bez trybu awaryjnego. Czysta funkcja: środowisko przychodzi w argumencie (testy bez process.env).

import { REQUEST_RESERVE_PLN } from "./cost";

export type AiEnv = Readonly<Record<string, string | undefined>>;

/** Modele, które wolno ustawić w `AI_MODEL` (każdy ma cennik w cost.ts). */
export const AI_MODELS = ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"] as const;
export type AiModel = (typeof AI_MODELS)[number];
export const DEFAULT_AI_MODEL: AiModel = "claude-opus-5-5";

export const AI_EFFORTS = ["low", "medium", "high"] as const;
export type AiEffort = (typeof AI_EFFORTS)[number];
export const DEFAULT_AI_EFFORT: AiEffort = "medium";

/** Kurs do limitu kosztów (nie księgowy); zmiana w env działa bez wydania. */
export const DEFAULT_USD_PLN = 4;

/**
 * Czego brakuje do włączenia: `provider` — AI_PROVIDER, `vendor` — AI_VENDOR_APPROVED (decyzja właściciela
 * o nowym podmiocie przetwarzającym), `key` — ANTHROPIC_API_KEY, `cap` — AI_MONTHLY_COST_CAP_PLN, `model` — AI_MODEL
 * lub AI_EFFORT spoza listy.
 */
export type AiGateBlock = "provider" | "vendor" | "key" | "cap" | "model";

export interface AiGateOpen {
  enabled: true;
  /** `fake` — odpowiedzi testowe bez dostawcy i bez kosztów; nigdy w produkcji. */
  provider: "anthropic" | "fake";
  model: AiModel;
  effort: AiEffort;
  monthlyCapPln: number;
  usdPln: number;
}

export type AiGate = AiGateOpen | { enabled: false; reason: AiGateBlock };

const positive = (raw: string | undefined): number | null => {
  const value = Number(raw?.trim());
  return raw !== undefined && raw.trim() !== "" && Number.isFinite(value) && value > 0 ? value : null;
};

function pick<T extends string>(raw: string | undefined, allowed: readonly T[], fallback: T): T | null {
  const value = raw?.trim();
  if (!value) return fallback;
  return (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

export function usdPlnRate(env: AiEnv): number {
  return positive(env.AI_USD_PLN_RATE) ?? DEFAULT_USD_PLN;
}

/** Stan bramki dla podanego środowiska. `production` = prawdziwe wdrożenie (NODE_ENV === "production"). */
export function aiGate(env: AiEnv, options: { production: boolean }): AiGate {
  const provider = env.AI_PROVIDER?.trim();
  const model = pick(env.AI_MODEL, AI_MODELS, DEFAULT_AI_MODEL);
  const effort = pick(env.AI_EFFORT, AI_EFFORTS, DEFAULT_AI_EFFORT);
  const cap = positive(env.AI_MONTHLY_COST_CAP_PLN);
  const usdPln = usdPlnRate(env);

  if (provider === "fake" && !options.production) {
    if (!model || !effort) return { enabled: false, reason: "model" };
    return { enabled: true, provider: "fake", model, effort, monthlyCapPln: cap ?? 100, usdPln };
  }
  if (provider !== "anthropic") return { enabled: false, reason: "provider" };
  if (env.AI_VENDOR_APPROVED?.trim() !== "true") return { enabled: false, reason: "vendor" };
  if (!env.ANTHROPIC_API_KEY?.trim()) return { enabled: false, reason: "key" };
  // Limit mniejszy niż zapas na jedno żądanie nie pozwoliłby zadać ani jednego pytania — to też „brak limitu”.
  if (cap === null || cap < REQUEST_RESERVE_PLN) return { enabled: false, reason: "cap" };
  // Model spoza cennika = błąd konfiguracji: zatrzymujemy się przed jakimkolwiek wywołaniem.
  if (!model || !effort) return { enabled: false, reason: "model" };
  return { enabled: true, provider: "anthropic", model, effort, monthlyCapPln: cap, usdPln };
}

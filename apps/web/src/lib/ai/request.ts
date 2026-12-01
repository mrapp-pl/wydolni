import "server-only";
import type { z } from "zod";
import { budgetStatus, NO_USAGE, type TokenUsage } from "@wydolni/assistant/cost";
import type { AiGateOpen } from "@wydolni/assistant/gate";
import { AI_LIMITS, type AiErrorCode } from "@wydolni/assistant/protocol";
import { readLimited } from "@wydolni/core/body-limit";
import { aiAccess } from "./access";
import { LedgerError, type Ledger } from "./ledger";

// Wspólny początek i koniec każdego płatnego żądania AI (rozmowa, rozpoznawanie posiłku). Kolejność ma znaczenie
// (fail-closed): obca strona → bramka i uprawnienia → rozmiar i kształt żądania → rezerwacja w liczniku kosztów →
// limit miesięczny. Dopiero po tym trasa woła dostawcę, a na końcu rozlicza tokeny (`settleAiRequest`).

const STATUS: Partial<Record<AiErrorCode, number>> = {
  AI_DISABLED: 503,
  FORBIDDEN: 403,
  BAD_REQUEST: 400,
  TOO_BIG: 413,
  AI_BUDGET: 429,
  AI_CONSENT: 403,
  DUPLICATE: 409,
  AI_BUSY: 503,
  AI_TIMEOUT: 504,
  AI_REFUSED: 422,
  AI_TRUNCATED: 502,
  AI_FAILED: 500,
};

export const refuseAi = (code: AiErrorCode) =>
  Response.json({ error: code }, { status: STATUS[code] ?? 500, headers: { "Cache-Control": "no-store" } });

/** Żądanie z innej strony niż nasza (nagłówek Origin z obcym hostem) — odrzucamy, zanim cokolwiek sprawdzimy. */
function crossSite(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host !== (request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host);
  } catch {
    return true;
  }
}

export interface OpenedAiRequest<T> {
  gate: AiGateOpen;
  ledger: Ledger;
  body: T;
  /** wydatki miesiąca razem z rezerwacją tego żądania */
  spentPln: number;
}

/** Sprawdza wszystko przed wywołaniem dostawcy. Zwraca otwarte żądanie albo gotową odpowiedź odmowy. */
export async function openAiRequest<S extends z.ZodType<{ requestKey: string }>>(
  request: Request,
  schema: S,
): Promise<{ ok: true; value: OpenedAiRequest<z.infer<S>> } | { ok: false; response: Response }> {
  const refuse = (code: AiErrorCode) => ({ ok: false as const, response: refuseAi(code) });
  if (crossSite(request)) return refuse("FORBIDDEN");
  const access = await aiAccess({ requireConsent: true });
  if (!access.ok) return refuse(access.code);
  const { gate, ledger } = access;

  if (Number(request.headers.get("content-length") ?? 0) > AI_LIMITS.maxBodyBytes) return refuse("TOO_BIG");
  const bytes = await readLimited(request.body, AI_LIMITS.maxBodyBytes);
  if (!bytes) return refuse("TOO_BIG");

  let json: unknown;
  try {
    json = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return refuse("BAD_REQUEST");
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) return refuse("BAD_REQUEST");
  const body = parsed.data as z.infer<S>;

  try {
    if ((await ledger.reserve(body.requestKey)) === "duplicate") return refuse("DUPLICATE");
    // Liczone razem z właśnie złożoną rezerwacją, więc dwa równoległe żądania widzą się nawzajem.
    const spentPln = await ledger.spentPln(gate.usdPln);
    if (spentPln > gate.monthlyCapPln) {
      await ledger.settle(body.requestKey, "failed", null, NO_USAGE);
      return refuse("AI_BUDGET");
    }
    return { ok: true, value: { gate, ledger, body, spentPln } };
  } catch (error) {
    // Baza odmówiła zapisu (np. konto bez roli administratora) albo jest niedostępna — bez licznika nie wołamy AI.
    return refuse(error instanceof LedgerError && error.code === "42501" ? "FORBIDDEN" : "AI_FAILED");
  }
}

/**
 * Rozlicza tokeny i zwraca budżet po żądaniu. Przy błędzie rozliczenia rezerwacja zostaje w liczniku jako pełny zapas,
 * więc limit jest bezpieczny; zwracamy wtedy budżet sprzed żądania.
 */
export async function settleAiRequest(
  opened: OpenedAiRequest<{ requestKey: string }>,
  outcome: { error: AiErrorCode | null; model: string | null; usage: TokenUsage },
): Promise<{ spentPln: number; capPln: number }> {
  const { gate, ledger, body } = opened;
  let budget = budgetStatus(opened.spentPln, gate.monthlyCapPln);
  try {
    await ledger.settle(body.requestKey, outcome.error ? "failed" : "completed", outcome.model, outcome.usage);
    budget = budgetStatus(await ledger.spentPln(gate.usdPln), gate.monthlyCapPln);
  } catch (error) {
    console.error("[ai] settle failed", { code: error instanceof LedgerError ? error.code : "unknown" });
  }
  return { spentPln: budget.spentPln, capPln: budget.capPln };
}

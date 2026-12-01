import "server-only";
import { mealRequestSchema, type MealResponse } from "@wydolni/assistant/meal";
import { recognizeMeal } from "@/lib/ai/meal";
import { openAiRequest, refuseAi, settleAiRequest } from "@/lib/ai/request";

// Posiłek z opisu albo zdjęcia → propozycja pozycji (produkt + gramy) do zatwierdzenia w Żywieniu.
// Sprawdzenia przed wywołaniem dostawcy i rozliczenie: lib/ai/request.ts. Opisu i zdjęć nie zapisujemy i nie logujemy.

export const maxDuration = 300;

export async function POST(request: Request) {
  const opened = await openAiRequest(request, mealRequestSchema);
  if (!opened.ok) return opened.response;
  const { gate, body } = opened.value;

  let outcome: Awaited<ReturnType<typeof recognizeMeal>>;
  try {
    outcome = await recognizeMeal({ gate, request: body, signal: request.signal });
  } catch (error) {
    // Nieprzewidziany błąd: nie wiemy, ile zużyto, więc rezerwacja zostaje w liczniku jako pełny zapas.
    console.error("[ai] meal crashed", { kind: error instanceof Error ? error.name : typeof error });
    return refuseAi("AI_FAILED");
  }
  const budget = await settleAiRequest(opened.value, outcome);
  if (outcome.error || !outcome.proposal) return refuseAi(outcome.error ?? "AI_FAILED");

  const response: MealResponse = { proposal: outcome.proposal, offUnavailable: outcome.offUnavailable, budget };
  return Response.json(response, { headers: { "Cache-Control": "no-store" } });
}

import "server-only";
import { budgetStatus } from "@wydolni/assistant/cost";
import { chatRequestSchema, type ChatEvent } from "@wydolni/assistant/protocol";
import { runChat, type ChatOutcome } from "@/lib/ai/chat";
import { openAiRequest, settleAiRequest } from "@/lib/ai/request";

// Rozmowa z asystentem AI. Sprawdzenia przed wywołaniem dostawcy i rozliczenie: lib/ai/request.ts.
// Odpowiedź to strumień zdarzeń JSON (jedno na linię). Treści rozmowy nie zapisujemy tu i nie logujemy —
// historię trzyma panel w danych użytkownika.

export const maxDuration = 300;

export async function POST(request: Request) {
  const opened = await openAiRequest(request, chatRequestSchema);
  if (!opened.ok) return opened.response;
  const { gate, body: chat, spentPln } = opened.value;

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let open = true;
      const emit = (event: ChatEvent) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          open = false; // klient się rozłączył — dalej tylko rozliczamy
        }
      };

      let outcome: ChatOutcome;
      try {
        outcome = await runChat({ gate, request: chat, emit, signal: request.signal });
      } catch (error) {
        // Nieprzewidziany błąd: nie wiemy, ile zużyto, więc rezerwacja zostaje w liczniku jako pełny zapas.
        console.error("[ai] chat crashed", { kind: error instanceof Error ? error.name : typeof error });
        const budget = budgetStatus(spentPln, gate.monthlyCapPln);
        emit({ type: "error", code: "AI_FAILED" });
        emit({ type: "done", budget: { spentPln: budget.spentPln, capPln: budget.capPln } });
        if (open) controller.close();
        return;
      }
      const budget = await settleAiRequest(opened.value, outcome);
      if (outcome.error) emit({ type: "error", code: outcome.error });
      emit({ type: "done", budget });
      if (open) controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}

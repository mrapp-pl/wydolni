import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { addUsage, costliestModel, NO_USAGE, type TokenUsage } from "@wydolni/assistant/cost";
import type { AiGateOpen } from "@wydolni/assistant/gate";
import { systemPrompt } from "@wydolni/assistant/prompt";
import type { AiErrorCode, ChatEvent, ChatRequest } from "@wydolni/assistant/protocol";
import { redactPii } from "@wydolni/assistant/redact";
import { ASSISTANT_TOOLS, runAssistantTool } from "@wydolni/assistant/tools";
import { todayLocal } from "@wydolni/core/calendar";

// Rozmowa z dostawcą AI (Anthropic). Jedyne miejsce w aplikacji, które używa klucza API.
// - Tekst przed wysłaniem przechodzi przez redactPii (e-mail, telefon, PESEL, konto, sekrety).
// - Liczby liczy kod: model woła narzędzia z @wydolni/assistant/tools, wynik wraca do niego jako dane.
// - Każde wywołanie jest płatne, więc SDK niczego nie ponawia (maxRetries: 0) — o ponowieniu decyduje użytkownik.
// - W logach tylko rodzaj błędu; treść błędu dostawcy może zawierać fragment rozmowy.

const MAX_TOKENS = 16_000;
/** Najwyżej tyle wywołań modelu na jedno pytanie (każda runda narzędzi to kolejne wywołanie). */
const MAX_ROUNDS = 6;
/** Krócej niż limit funkcji serwerowej (300 s), żeby zdążyć rozliczyć zużycie. */
const TIMEOUT_MS = 240_000;
/** Gdy model odmówi z powodu filtra bezpieczeństwa, dostawca sam ponawia żądanie na modelu zapasowym. */
const FALLBACK_BETA = "server-side-fallback-2026-07-01";
const MODELS_WITH_FALLBACK = new Set(["claude-opus-5-5", "claude-sonnet-5-5"]);

export interface ChatOutcome {
  /** null = odpowiedź kompletna. */
  error: AiErrorCode | null;
  /** Model do wyceny (najdroższy z użytych) albo null, gdy dostawca nie został wywołany. */
  model: string | null;
  usage: TokenUsage;
}

export interface ChatRun {
  gate: AiGateOpen;
  request: ChatRequest;
  emit(event: ChatEvent): void;
  signal: AbortSignal;
}

const TOOLS: Anthropic.Beta.BetaTool[] = ASSISTANT_TOOLS.map((tool) => ({
  name: tool.name,
  description: tool.description,
  input_schema: tool.inputSchema as Anthropic.Beta.BetaTool.InputSchema,
  eager_input_streaming: true,
}));

function toMessages(request: ChatRequest): Anthropic.Beta.BetaMessageParam[] {
  return request.messages.map((message) => {
    const text = redactPii(message.content);
    if (message.role === "assistant" || !message.images?.length) return { role: message.role, content: text };
    return {
      role: "user",
      content: [
        ...message.images.map(
          (image): Anthropic.Beta.BetaImageBlockParam => ({ type: "image", source: { type: "base64", media_type: image.mediaType, data: image.data } }),
        ),
        { type: "text", text },
      ],
    };
  });
}

function usageOf(message: Anthropic.Beta.BetaMessage): { usage: TokenUsage; models: (string | null)[] } {
  const top: TokenUsage = {
    inputTokens: message.usage.input_tokens,
    outputTokens: message.usage.output_tokens,
    cacheReadTokens: message.usage.cache_read_input_tokens ?? 0,
    cacheWriteTokens: message.usage.cache_creation_input_tokens ?? 0,
  };
  const models: (string | null)[] = [message.model];
  let sum = NO_USAGE;
  // Przy przełączeniu na model zapasowy rozbicie zawiera też odrzuconą próbę — liczymy wszystko.
  for (const iteration of message.usage.iterations ?? []) {
    sum = addUsage(sum, {
      inputTokens: iteration.input_tokens,
      outputTokens: iteration.output_tokens,
      cacheReadTokens: iteration.cache_read_input_tokens,
      cacheWriteTokens: iteration.cache_creation_input_tokens,
    });
    if ("model" in iteration) models.push(iteration.model);
  }
  // Nigdy mniej niż suma podana wprost w odpowiedzi.
  return {
    usage: {
      inputTokens: Math.max(sum.inputTokens, top.inputTokens),
      outputTokens: Math.max(sum.outputTokens, top.outputTokens),
      cacheReadTokens: Math.max(sum.cacheReadTokens, top.cacheReadTokens),
      cacheWriteTokens: Math.max(sum.cacheWriteTokens, top.cacheWriteTokens),
    },
    models,
  };
}

export function errorCode(error: unknown): AiErrorCode {
  if (error instanceof Anthropic.APIConnectionTimeoutError) return "AI_TIMEOUT";
  if (error instanceof Anthropic.RateLimitError) return "AI_BUSY";
  if (error instanceof Anthropic.InternalServerError) return "AI_BUSY";
  return "AI_FAILED";
}

export function logFailure(error: unknown): void {
  const status = error instanceof Anthropic.APIError ? error.status : undefined;
  console.error("[ai] chat failed", { kind: error instanceof Error ? error.name : typeof error, status });
}

/** Odpowiedź testowa bez dostawcy i bez kosztów (AI_PROVIDER=fake, nigdy w produkcji) — do pracy nad ekranami. */
async function runFake({ emit }: ChatRun): Promise<ChatOutcome> {
  const pause = () => new Promise((resolve) => setTimeout(resolve, 120));
  emit({ type: "tool", name: "tempa_treningowe" });
  await pause();
  const paces = runAssistantTool("tempa_treningowe", { dystans: "10k", czas: "50:00" });
  const easy = paces.ok
    ? (JSON.parse(paces.content) as { strefy: { strefa: string; tempo_min_km: string }[] }).strefy.find((zone) => zone.strefa === "E")?.tempo_min_km
    : null;
  const chunks = [
    "To odpowiedź testowa — dostawca AI nie został wywołany. ",
    "Narzędzie liczące działa: dla wyniku 50:00 na 10 km ",
    `spokojny bieg to ${easy ?? "—"} min/km.`,
  ];
  for (const text of chunks) {
    emit({ type: "text", text });
    await pause();
  }
  return { error: null, model: null, usage: NO_USAGE };
}

export async function runChat(run: ChatRun): Promise<ChatOutcome> {
  const { gate, request, emit, signal } = run;
  if (gate.provider === "fake") return runFake(run);

  const client = new Anthropic({ maxRetries: 0, timeout: TIMEOUT_MS });
  const prompt = systemPrompt({
    mode: request.mode,
    instructions: request.instructions ? redactPii(request.instructions) : null,
    context: redactPii(request.context),
    today: todayLocal(),
  });
  const messages = toMessages(request);
  let usage = NO_USAGE;
  const models: (string | null)[] = [];
  let anyText = false;

  try {
    for (let round = 0; round < MAX_ROUNDS; round++) {
      let roundStarted = false;
      const stream = client.beta.messages.stream(
        {
          model: gate.model,
          max_tokens: MAX_TOKENS,
          thinking: { type: "adaptive" },
          output_config: { effort: gate.effort },
          // Stała część instrukcji i dane rozmowy nie zmieniają się w trakcie sesji — dostawca może je trzymać w pamięci podręcznej.
          system: [
            { type: "text", text: prompt.stable },
            { type: "text", text: prompt.session, cache_control: { type: "ephemeral" } },
          ],
          tools: TOOLS,
          messages,
          ...(MODELS_WITH_FALLBACK.has(gate.model) ? { betas: [FALLBACK_BETA], fallbacks: "default" as const } : {}),
        },
        { signal },
      );
      stream.on("text", (delta) => {
        // Tekst kolejnej rundy (po narzędziach) zaczynamy od nowego akapitu.
        if (!roundStarted && anyText) emit({ type: "text", text: "\n\n" });
        roundStarted = true;
        anyText = true;
        emit({ type: "text", text: delta });
      });

      const message = await stream.finalMessage();
      const counted = usageOf(message);
      usage = addUsage(usage, counted.usage);
      models.push(...counted.models);
      const done = (error: AiErrorCode | null): ChatOutcome => ({ error, model: costliestModel(models), usage });

      // Odmowa może uciąć wywołanie narzędzia w połowie — nie uruchamiamy narzędzi z takiej tury.
      if (message.stop_reason === "refusal") return done("AI_REFUSED");
      if (message.stop_reason === "max_tokens") return done("AI_TRUNCATED");
      const toolUses = message.content.filter((block): block is Anthropic.Beta.BetaToolUseBlock => block.type === "tool_use");
      if (message.stop_reason !== "tool_use" || toolUses.length === 0) return done(null);

      messages.push({ role: "assistant", content: message.content });
      // Wszystkie wyniki w jednej wiadomości użytkownika (tak model zachowuje równoległe wywołania).
      const results = toolUses.map((use): Anthropic.Beta.BetaToolResultBlockParam => {
        emit({ type: "tool", name: use.name });
        const result = runAssistantTool(use.name, use.input);
        return { type: "tool_result", tool_use_id: use.id, content: result.content, is_error: !result.ok };
      });
      messages.push({ role: "user", content: results });
    }
    return { error: "AI_FAILED", model: costliestModel(models), usage };
  } catch (error) {
    // Przerwanie przez użytkownika to nie awaria: rozliczamy to, co już zużyte.
    if (!(error instanceof Anthropic.APIUserAbortError)) logFailure(error);
    return { error: errorCode(error), model: costliestModel(models), usage };
  }
}

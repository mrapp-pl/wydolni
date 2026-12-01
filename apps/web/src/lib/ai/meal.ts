import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { addUsage, costliestModel, NO_USAGE, type TokenUsage } from "@wydolni/assistant/cost";
import type { AiGateOpen } from "@wydolni/assistant/gate";
import {
  applyChoices,
  cleanRecognition,
  MATCH_INSTRUCTIONS,
  matchOutputSchema,
  matchPrompt,
  mergeCandidates,
  offQueries,
  RECOGNIZE_INSTRUCTIONS,
  recognitionOutputSchema,
  type MatchOutput,
  type MealCandidate,
  type MealProposal,
  type MealRequest,
  type Recognition,
} from "@wydolni/assistant/meal";
import type { AiErrorCode } from "@wydolni/assistant/protocol";
import { redactPii } from "@wydolni/assistant/redact";
import { GENERIC_FOODS } from "@wydolni/core/generic-foods";
import { rankFoods } from "@wydolni/data/nutrition";
import { searchOff } from "@/lib/off-server";
import { errorCode, logFailure } from "./chat";

// Posiłek z opisu albo zdjęcia (logika i instrukcje: packages/assistant/src/meal.ts). Dwa wywołania modelu:
// rozpoznanie (produkty i gramy) i wybór kandydata z listy. Kalorii tu nie liczymy — liczy je panel przez
// @wydolni/core z wartości na 100 g wybranego produktu. maxRetries: 0, w logach tylko rodzaj błędu.

const TIMEOUT_MS = 100_000;
/** Ile wyników Open Food Facts bierzemy na pozycję (reszta miejsc dla własnych produktów). */
const OFF_PER_ITEM = 4;
const OWN_PER_ITEM = 2;
const GENERIC_PER_ITEM = 2;

export interface MealOutcome {
  error: AiErrorCode | null;
  model: string | null;
  usage: TokenUsage;
  proposal: MealProposal | null;
  offUnavailable: boolean;
}

interface Counted {
  usage: TokenUsage;
  models: (string | null)[];
}

function count(counted: Counted, message: Anthropic.Message): void {
  counted.usage = addUsage(counted.usage, {
    inputTokens: message.usage.input_tokens,
    outputTokens: message.usage.output_tokens,
    cacheReadTokens: message.usage.cache_read_input_tokens ?? 0,
    cacheWriteTokens: message.usage.cache_creation_input_tokens ?? 0,
  });
  counted.models.push(message.model);
}

/** Kandydaci każdej pozycji: własne produkty, produkty podstawowe (USDA) — luźne dopasowanie nazwy — i Open Food Facts. */
async function findCandidates(
  recognition: Recognition,
  request: MealRequest,
  signal: AbortSignal,
): Promise<{ candidates: MealCandidate[][]; offUnavailable: boolean }> {
  const offResults = new Map<string, MealCandidate[]>();
  let offUnavailable = false;
  // Równolegle: najwyżej 6 zapytań, a licznik w lib/off-server.ts i tak nie przepuści więcej, niż pozwala OFF.
  const queries = offQueries(recognition.items);
  const results = await Promise.all(queries.map((query) => searchOff(query, signal)));
  queries.forEach((query, i) => {
    const result = results[i]!;
    if (!result.ok) {
      offUnavailable = true;
      return;
    }
    offResults.set(query, result.products.slice(0, OFF_PER_ITEM).map((food): MealCandidate => ({ kind: "off", food })));
  });
  const candidates = recognition.items.map((item) => {
    const own = rankFoods(request.ownFoods, item.name, OWN_PER_ITEM).map(
      (food): MealCandidate => ({ kind: "own", foodId: food.id, name: food.name, brand: food.brand }),
    );
    const generic = rankFoods(GENERIC_FOODS, item.name, GENERIC_PER_ITEM).map(
      (food): MealCandidate => ({ kind: "generic", code: food.code, name: food.name }),
    );
    return mergeCandidates(own, generic, offResults.get(item.name.toLocaleLowerCase("pl").trim()) ?? []);
  });
  return { candidates, offUnavailable };
}

/** Odpowiedź testowa (AI_PROVIDER=fake, nigdy w produkcji): stałe pozycje, prawdziwe wyszukiwanie, pierwszy kandydat. */
async function recognizeFake(request: MealRequest, signal: AbortSignal): Promise<MealOutcome> {
  const recognition = cleanRecognition({
    pozycje: [
      { nazwa: "płatki owsiane", gramy: 60, porcja: "6 łyżek", pewnosc: "srednia" },
      { nazwa: "banan", gramy: 120, porcja: "1 sztuka", pewnosc: "srednia" },
      { nazwa: "mleko 2%", gramy: 200, porcja: "szklanka", pewnosc: "niska" },
    ],
    pytanie: "To odpowiedź testowa — dostawca AI nie został wywołany.",
    to_nie_jedzenie: false,
  });
  const { candidates, offUnavailable } = await findCandidates(recognition, request, signal);
  const choices: MatchOutput = {
    wybory: candidates.map((list, i) => ({ pozycja: i + 1, kandydat: list.length ? `p${i + 1}-1` : null })),
  };
  return { error: null, model: null, usage: NO_USAGE, proposal: applyChoices(recognition, candidates, choices), offUnavailable };
}

export async function recognizeMeal({ gate, request, signal }: { gate: AiGateOpen; request: MealRequest; signal: AbortSignal }): Promise<MealOutcome> {
  if (gate.provider === "fake") return recognizeFake(request, signal);

  const client = new Anthropic({ maxRetries: 0, timeout: TIMEOUT_MS });
  const counted: Counted = { usage: NO_USAGE, models: [] };
  const done = (error: AiErrorCode | null, proposal: MealProposal | null = null, offUnavailable = false): MealOutcome => ({
    error,
    model: costliestModel(counted.models),
    usage: counted.usage,
    proposal,
    offUnavailable,
  });

  // 1. Rozpoznanie: produkty i gramy.
  const description = redactPii(request.description.trim());
  let recognition: Recognition;
  try {
    const message = await client.messages.parse(
      {
        model: gate.model,
        max_tokens: 8000,
        thinking: { type: "adaptive" },
        output_config: { effort: gate.effort, format: zodOutputFormat(recognitionOutputSchema) },
        system: RECOGNIZE_INSTRUCTIONS,
        messages: [
          {
            role: "user",
            content: [
              ...request.images.map(
                (image): Anthropic.ImageBlockParam => ({ type: "image", source: { type: "base64", media_type: image.mediaType, data: image.data } }),
              ),
              { type: "text", text: description ? `Opis posiłku: ${description}` : "Rozpoznaj posiłek ze zdjęcia." },
            ],
          },
        ],
      },
      { signal },
    );
    count(counted, message);
    if (message.stop_reason === "refusal") return done("AI_REFUSED");
    if (message.stop_reason === "max_tokens") return done("AI_TRUNCATED");
    if (!message.parsed_output) return done("AI_FAILED");
    recognition = cleanRecognition(message.parsed_output);
  } catch (error) {
    if (!(error instanceof Anthropic.APIUserAbortError)) logFailure(error);
    return done(errorCode(error));
  }
  if (recognition.items.length === 0) return done(null, applyChoices(recognition, [], null));

  // 2. Kandydaci z własnych produktów i Open Food Facts.
  const { candidates, offUnavailable } = await findCandidates(recognition, request, signal);
  if (candidates.every((list) => list.length === 0)) return done(null, applyChoices(recognition, candidates, null), offUnavailable);

  // 3. Wybór kandydata po identyfikatorze. Błąd tego kroku nie przekreśla rozpoznania — użytkownik wybierze sam.
  let choices: MatchOutput | null = null;
  try {
    const message = await client.messages.parse(
      {
        model: gate.model,
        max_tokens: 4000,
        output_config: { effort: "low", format: zodOutputFormat(matchOutputSchema) },
        system: MATCH_INSTRUCTIONS,
        messages: [{ role: "user", content: matchPrompt(recognition.items, candidates) }],
      },
      { signal },
    );
    count(counted, message);
    if (message.stop_reason !== "refusal" && message.stop_reason !== "max_tokens") choices = message.parsed_output ?? null;
  } catch (error) {
    if (error instanceof Anthropic.APIUserAbortError) return done(errorCode(error));
    logFailure(error);
  }
  return done(null, applyChoices(recognition, candidates, choices), offUnavailable);
}

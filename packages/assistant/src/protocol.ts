// Umowa między panelem a trasą /api/ai/chat: kształt żądania (Zod — granica systemu), zdarzenia strumienia
// odpowiedzi i kody błędów. Wspólne dla web i mobile, żeby obie strony nie mogły się rozjechać.

import { z } from "zod";

/** Limity jednego żądania. Całe ciało musi zmieścić się w limicie funkcji serwerowej (ok. 4,5 MB). */
export const AI_LIMITS = {
  maxMessages: 40,
  /** jedna wiadomość w historii (odpowiedź asystenta bywa dłuższa niż pytanie) */
  maxMessageChars: 60_000,
  /** wiadomość pisana przez użytkownika — pilnuje tego pole w panelu */
  maxUserMessageChars: 20_000,
  /** cała historia w jednym żądaniu; starsze wiadomości odpadają (trimHistory) */
  maxHistoryChars: 200_000,
  maxContextChars: 60_000,
  maxInstructionsChars: 20_000,
  maxImages: 4,
  /** base64 jednego obrazu po zmniejszeniu w przeglądarce (ok. 0,65 MB pliku) */
  maxImageBase64Chars: 900_000,
  maxBodyBytes: 4_000_000,
} as const;

export const AI_MODES = ["assistant", "athlete"] as const;
/** `assistant` — rozmowa o własnych danych; `athlete` — sesja analizy podopiecznego. */
export type AiMode = (typeof AI_MODES)[number];

export const IMAGE_MEDIA_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type ImageMediaType = (typeof IMAGE_MEDIA_TYPES)[number];

/** Zrzut ekranu albo zdjęcie po zmniejszeniu w przeglądarce (base64 bez nagłówka `data:`). */
export const chatImageSchema = z.object({
  mediaType: z.enum(IMAGE_MEDIA_TYPES),
  data: z
    .string()
    .min(1)
    .max(AI_LIMITS.maxImageBase64Chars)
    .regex(/^[A-Za-z0-9+/]+=*$/),
});

const message = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(AI_LIMITS.maxMessageChars),
  images: z.array(chatImageSchema).max(AI_LIMITS.maxImages).optional(),
});

export const chatRequestSchema = z
  .object({
    /** Identyfikator żądania: to samo żądanie nie zostanie wysłane ani policzone dwa razy. */
    requestKey: z.uuid(),
    mode: z.enum(AI_MODES),
    /** Dane do rozmowy przygotowane przez aplikację (karta podopiecznego albo podsumowanie własnych danych). */
    context: z.string().max(AI_LIMITS.maxContextChars),
    /** Własne instrukcje użytkownika doklejane do instrukcji asystenta. */
    instructions: z.string().max(AI_LIMITS.maxInstructionsChars).nullable(),
    messages: z.array(message).min(1).max(AI_LIMITS.maxMessages),
  })
  .refine((request) => request.messages.at(-1)?.role === "user", { message: "last message must come from the user" })
  .refine((request) => request.messages.reduce((sum, m) => sum + m.content.length, 0) <= AI_LIMITS.maxHistoryChars, {
    message: "history too long",
  })
  .refine((request) => request.messages.every((m) => m.role === "user" || !m.images?.length), {
    message: "only user messages carry images",
  });

export type ChatRequest = z.infer<typeof chatRequestSchema>;
export type ChatMessage = ChatRequest["messages"][number];
export type ChatImage = NonNullable<ChatMessage["images"]>[number];

export const AI_ERROR_CODES = [
  /** bramka zamknięta (brak klucza, limitu albo akceptacji dostawcy) */
  "AI_DISABLED",
  /** asystent jest na razie tylko dla właściciela */
  "FORBIDDEN",
  "BAD_REQUEST",
  "TOO_BIG",
  /** miesięczny limit kosztów wyczerpany */
  "AI_BUDGET",
  /** brak zgody na funkcje AI (konto) — nic nie wychodzi do dostawcy */
  "AI_CONSENT",
  /** to samo żądanie przyszło drugi raz */
  "DUPLICATE",
  /** dostawca przeciążony — można spróbować ponownie */
  "AI_BUSY",
  "AI_TIMEOUT",
  /** model odmówił odpowiedzi */
  "AI_REFUSED",
  /** odpowiedź ucięta na limicie długości */
  "AI_TRUNCATED",
  "AI_FAILED",
] as const;
export type AiErrorCode = (typeof AI_ERROR_CODES)[number];

const budget = z.object({ spentPln: z.number(), capPln: z.number() });

/** Zdarzenia strumienia odpowiedzi (jedno na linię, JSON). */
export const chatEventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), text: z.string() }),
  /** model woła narzędzie liczące — panel pokazuje „Liczę…” */
  z.object({ type: z.literal("tool"), name: z.string() }),
  z.object({ type: z.literal("done"), budget }),
  z.object({ type: z.literal("error"), code: z.enum(AI_ERROR_CODES) }),
]);
export type ChatEvent = z.infer<typeof chatEventSchema>;

export const aiStatusSchema = z.object({
  /** Czy pokazywać asystenta i panel trenera w menu (tylko właściciel). */
  visible: z.boolean(),
  enabled: z.boolean(),
  /** Czego brakuje do włączenia (nazwa warunku bramki) albo null. */
  missing: z.enum(["provider", "vendor", "key", "cap", "model"]).nullable(),
  model: z.string().nullable(),
  budget: budget.nullable(),
});
export type AiStatus = z.infer<typeof aiStatusSchema>;

export const AI_STATUS_HIDDEN: AiStatus = { visible: false, enabled: false, missing: null, model: null, budget: null };

/**
 * Historia do wysłania: najnowsze wiadomości mieszczące się w limicie liczby i łącznej długości, zaczynając od
 * wiadomości użytkownika (model wymaga, żeby rozmowa zaczynała się od użytkownika). Ostatnia wiadomość zostaje
 * zawsze. Obrazy idą tylko z ostatnią wiadomością — starszych nie przechowujemy.
 */
export function trimHistory<T extends { role: "user" | "assistant"; content: string }>(
  messages: readonly T[],
  limits: { maxMessages?: number; maxChars?: number } = {},
): T[] {
  const maxMessages = limits.maxMessages ?? AI_LIMITS.maxMessages;
  const maxChars = limits.maxChars ?? AI_LIMITS.maxHistoryChars;
  let start = messages.length;
  let chars = 0;
  while (start > 0 && messages.length - start < maxMessages) {
    const next = messages[start - 1]!;
    if (start < messages.length && chars + next.content.length > maxChars) break;
    chars += next.content.length;
    start--;
  }
  while (start < messages.length - 1 && messages[start]?.role !== "user") start++;
  return messages.slice(start);
}

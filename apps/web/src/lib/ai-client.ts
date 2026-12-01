"use client";

import {
  AI_ERROR_CODES,
  AI_LIMITS,
  chatEventSchema,
  type AiErrorCode,
  type ChatEvent,
  type ChatImage,
  type ChatRequest,
} from "@wydolni/assistant/protocol";
import { mealResponseSchema, type MealRequest, type MealResponse } from "@wydolni/assistant/meal";

// Klient rozmowy z asystentem: wysyła żądanie do /api/ai/chat i czyta strumień zdarzeń (jedno JSON na linię).
// Błędy sieci i odpowiedzi spoza umowy zamienia na zdarzenie błędu — ekran obsługuje jeden kształt.

export type ClientError = AiErrorCode | "network";

export type ClientEvent = Exclude<ChatEvent, { type: "error" }> | { type: "error"; code: ClientError };

const isErrorCode = (value: unknown): value is AiErrorCode => (AI_ERROR_CODES as readonly unknown[]).includes(value);

export async function* streamChat(request: ChatRequest, signal: AbortSignal): AsyncGenerator<ClientEvent> {
  let response: Response;
  try {
    response = await fetch("/api/ai/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      credentials: "same-origin",
      signal,
    });
  } catch {
    if (!signal.aborted) yield { type: "error", code: "network" };
    return;
  }

  if (!response.ok || !response.body) {
    const body = (await response.json().catch(() => null)) as { error?: unknown } | null;
    yield { type: "error", code: isErrorCode(body?.error) ? body.error : "AI_FAILED" };
    return;
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += value;
      let newline = buffer.indexOf("\n");
      while (newline >= 0) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 1);
        newline = buffer.indexOf("\n");
        if (!line) continue;
        let json: unknown;
        try {
          json = JSON.parse(line);
        } catch {
          continue;
        }
        const event = chatEventSchema.safeParse(json);
        if (event.success) yield event.data;
      }
    }
  } catch {
    if (!signal.aborted) yield { type: "error", code: "network" };
  }
}

/** Posiłek z opisu albo zdjęcia: propozycja pozycji do zatwierdzenia albo kod błędu. */
export async function recognizeMeal(request: MealRequest, signal: AbortSignal): Promise<{ ok: true; value: MealResponse } | { ok: false; code: ClientError }> {
  let response: Response;
  try {
    response = await fetch("/api/ai/meal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      credentials: "same-origin",
      signal,
    });
  } catch {
    return { ok: false, code: "network" };
  }
  const json = (await response.json().catch(() => null)) as unknown;
  if (!response.ok) {
    const error = (json as { error?: unknown } | null)?.error;
    return { ok: false, code: isErrorCode(error) ? error : "AI_FAILED" };
  }
  const parsed = mealResponseSchema.safeParse(json);
  return parsed.success ? { ok: true, value: parsed.data } : { ok: false, code: "AI_FAILED" };
}

/** Dłuższy bok obrazu po zmniejszeniu (px) — tyle wystarcza do odczytania tabeli ze zrzutu ekranu. */
const MAX_EDGE = 1568;

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error("read failed"));
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.readAsDataURL(blob);
  });
}

function encode(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}

/**
 * Obraz ze schowka albo pliku → JPEG zmniejszony w przeglądarce, gotowy do wysłania. Oryginał nie opuszcza
 * urządzenia. Zwraca null, gdy plik nie jest obrazem albo nie da się go zmieścić w limicie.
 */
export async function prepareImage(file: Blob): Promise<(ChatImage & { previewUrl: string }) | null> {
  if (!file.type.startsWith("image/")) return null;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return null;
  }
  try {
    for (const [edge, quality] of [
      [MAX_EDGE, 0.85],
      [MAX_EDGE, 0.7],
      [1100, 0.7],
    ] as const) {
      const scale = Math.min(1, edge / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");
      if (!context) return null;
      // Białe tło: zrzuty PNG z przezroczystością nie mogą stać się czarne po zapisie do JPEG.
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await encode(canvas, quality);
      if (!blob) return null;
      const data = await toBase64(blob);
      if (data.length <= AI_LIMITS.maxImageBase64Chars) {
        return { mediaType: "image/jpeg", data, previewUrl: URL.createObjectURL(blob) };
      }
    }
    return null;
  } finally {
    bitmap.close();
  }
}

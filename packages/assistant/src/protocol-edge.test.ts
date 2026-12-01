import { describe, expect, it } from "vitest";
import {
  AI_ERROR_CODES,
  AI_LIMITS,
  AI_MODES,
  AI_STATUS_HIDDEN,
  aiStatusSchema,
  chatEventSchema,
  chatImageSchema,
  chatRequestSchema,
  IMAGE_MEDIA_TYPES,
} from "./protocol";

const KEY = "11111111-1111-4111-8111-111111111111";
const request = (messages: unknown[]) => ({ requestKey: KEY, mode: "assistant", context: "", instructions: null, messages });

describe("chatImageSchema", () => {
  it("przyjmuje dozwolone typy i base64", () => {
    for (const mediaType of IMAGE_MEDIA_TYPES) expect(chatImageSchema.safeParse({ mediaType, data: "QUJD" }).success).toBe(true);
    expect(chatImageSchema.safeParse({ mediaType: "image/png", data: "QUJDRA==" }).success).toBe(true);
  });

  it("odrzuca inny typ, pusty lub nie-base64 oraz zbyt duży obraz", () => {
    expect(chatImageSchema.safeParse({ mediaType: "image/gif", data: "QUJD" }).success).toBe(false);
    expect(chatImageSchema.safeParse({ mediaType: "image/png", data: "" }).success).toBe(false);
    expect(chatImageSchema.safeParse({ mediaType: "image/png", data: "data:image/png;base64,QUJD" }).success).toBe(false);
    expect(chatImageSchema.safeParse({ mediaType: "image/png", data: "A".repeat(AI_LIMITS.maxImageBase64Chars + 1) }).success).toBe(false);
  });
});

describe("chatRequestSchema — obrazy", () => {
  const image = { mediaType: "image/png", data: "QUJD" };

  it("pozwala na obrazy tylko w wiadomościach użytkownika", () => {
    expect(chatRequestSchema.safeParse(request([{ role: "user", content: "co tu widać?", images: [image] }])).success).toBe(true);
    const bad = request([
      { role: "user", content: "a" },
      { role: "assistant", content: "b", images: [image] },
      { role: "user", content: "c" },
    ]);
    expect(chatRequestSchema.safeParse(bad).success).toBe(false);
  });

  it("ogranicza liczbę obrazów", () => {
    const images = Array.from({ length: AI_LIMITS.maxImages + 1 }, () => image);
    expect(chatRequestSchema.safeParse(request([{ role: "user", content: "x", images }])).success).toBe(false);
  });

  it("przycina białe znaki i odrzuca pustą treść", () => {
    expect(chatRequestSchema.safeParse(request([{ role: "user", content: "   " }])).success).toBe(false);
  });
});

describe("chatEventSchema", () => {
  it("zna każdy kod błędu i odrzuca nieznany", () => {
    for (const code of AI_ERROR_CODES) expect(chatEventSchema.safeParse({ type: "error", code }).success).toBe(true);
    expect(chatEventSchema.safeParse({ type: "error", code: "NOPE" }).success).toBe(false);
  });

  it("wymaga budżetu w zdarzeniu done", () => {
    expect(chatEventSchema.safeParse({ type: "done", budget: { spentPln: 1, capPln: 50 } }).success).toBe(true);
    expect(chatEventSchema.safeParse({ type: "done" }).success).toBe(false);
  });
});

describe("aiStatusSchema i stałe", () => {
  it("AI_STATUS_HIDDEN jest poprawnym statusem i nic nie ujawnia", () => {
    expect(aiStatusSchema.safeParse(AI_STATUS_HIDDEN).success).toBe(true);
    expect(AI_STATUS_HIDDEN).toEqual({ visible: false, enabled: false, missing: null, model: null, budget: null });
  });

  it("missing przyjmuje tylko nazwy warunków bramki", () => {
    const base = { ...AI_STATUS_HIDDEN, visible: true };
    for (const missing of ["provider", "vendor", "key", "cap", "model"]) expect(aiStatusSchema.safeParse({ ...base, missing }).success).toBe(true);
    expect(aiStatusSchema.safeParse({ ...base, missing: "password" }).success).toBe(false);
  });

  it("tryby i kody błędów są unikalne", () => {
    expect(new Set(AI_MODES).size).toBe(AI_MODES.length);
    expect(new Set(AI_ERROR_CODES).size).toBe(AI_ERROR_CODES.length);
  });
});

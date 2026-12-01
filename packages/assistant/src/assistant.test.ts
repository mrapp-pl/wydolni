import { describe, expect, it } from "vitest";
import { athleteAiAllowed, athleteContext, athleteFirstName, type AthleteCard } from "./context";
import {
  addUsage,
  billingMonthStart,
  billingQueryFrom,
  budgetStatus,
  costliestModel,
  monthSpendPln,
  REQUEST_RESERVE_PLN,
  usageCostUsd,
  type UsageRow,
} from "./cost";
import { aiGate } from "./gate";
import { systemPrompt } from "./prompt";
import { AI_LIMITS, chatEventSchema, chatRequestSchema, trimHistory } from "./protocol";
import { redactPii } from "./redact";
import { ASSISTANT_TOOLS, runAssistantTool } from "./tools";

const READY = {
  AI_PROVIDER: "anthropic",
  AI_VENDOR_APPROVED: "true",
  ANTHROPIC_API_KEY: "test-key",
  AI_MONTHLY_COST_CAP_PLN: "50",
};

describe("aiGate (fail-closed)", () => {
  it("puste środowisko = wyłączone", () => {
    expect(aiGate({}, { production: true })).toEqual({ enabled: false, reason: "provider" });
  });

  it.each([
    ["AI_PROVIDER", "provider"],
    ["AI_VENDOR_APPROVED", "vendor"],
    ["ANTHROPIC_API_KEY", "key"],
    ["AI_MONTHLY_COST_CAP_PLN", "cap"],
  ] as const)("brak %s zamyka bramkę (%s)", (name, reason) => {
    const env = { ...READY, [name]: undefined };
    expect(aiGate(env, { production: true })).toEqual({ enabled: false, reason });
  });

  it("limit 0, ujemny albo tekst = brak limitu = wyłączone", () => {
    for (const cap of ["0", "-5", "dużo", " ", "2.99"]) {
      expect(aiGate({ ...READY, AI_MONTHLY_COST_CAP_PLN: cap }, { production: true })).toEqual({ enabled: false, reason: "cap" });
    }
  });

  it("akceptacja dostawcy musi być dokładnie „true”", () => {
    expect(aiGate({ ...READY, AI_VENDOR_APPROVED: "1" }, { production: true })).toEqual({ enabled: false, reason: "vendor" });
  });

  it("komplet warunków włącza z domyślnym modelem i kursem", () => {
    expect(aiGate(READY, { production: true })).toEqual({
      enabled: true,
      provider: "anthropic",
      model: "claude-opus-5-5",
      effort: "medium",
      monthlyCapPln: 50,
      usdPln: 4,
    });
  });

  it("model albo effort spoza listy zatrzymuje przed wywołaniem", () => {
    expect(aiGate({ ...READY, AI_MODEL: "gpt-9" }, { production: true })).toEqual({ enabled: false, reason: "model" });
    expect(aiGate({ ...READY, AI_EFFORT: "max" }, { production: true })).toEqual({ enabled: false, reason: "model" });
    expect(aiGate({ ...READY, AI_MODEL: "claude-sonnet-5-5", AI_EFFORT: "high" }, { production: true })).toMatchObject({
      enabled: true,
      model: "claude-sonnet-5-5",
      effort: "high",
    });
  });

  it("dostawca testowy działa tylko poza produkcją", () => {
    expect(aiGate({ AI_PROVIDER: "fake" }, { production: false })).toMatchObject({ enabled: true, provider: "fake" });
    expect(aiGate({ AI_PROVIDER: "fake" }, { production: true })).toEqual({ enabled: false, reason: "provider" });
  });
});

describe("koszty i limit miesięczny", () => {
  const row = (patch: Partial<UsageRow>): UsageRow => ({
    status: "completed",
    model: "claude-opus-5-5",
    input_tokens: 0,
    output_tokens: 0,
    cache_read_tokens: 0,
    cache_write_tokens: 0,
    created_at: "2026-11-12T10:00:00Z",
    ...patch,
  });
  const now = new Date("2026-11-12T18:00:00Z");

  it("koszt z tokenów wg cennika modelu", () => {
    const usage = { inputTokens: 1_000_000, outputTokens: 100_000, cacheReadTokens: 0, cacheWriteTokens: 0 };
    expect(usageCostUsd("claude-opus-5-5", usage)).toBeCloseTo(4 + 2, 6);
    expect(usageCostUsd("claude-sonnet-5-5", usage)).toBeCloseTo(2 + 1, 6);
  });

  it("odczyt z pamięci podręcznej tańszy, zapis droższy niż zwykłe wejście", () => {
    const base = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };
    expect(usageCostUsd("claude-opus-5-5", { ...base, cacheReadTokens: 1_000_000 })).toBeCloseTo(0.2, 6);
    expect(usageCostUsd("claude-opus-5-5", { ...base, cacheWriteTokens: 1_000_000 })).toBeCloseTo(5, 6);
  });

  it("nieznany model liczony najdroższą stawką (limit nie może być zaniżony)", () => {
    const usage = { inputTokens: 1_000_000, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };
    expect(usageCostUsd("claude-nowy-9", usage)).toBe(5);
    expect(usageCostUsd(null, usage)).toBe(5);
  });

  it("żądanie obsłużone przez kilka modeli wyceniamy najdroższym; suma zużycia z rund", () => {
    expect(costliestModel(["claude-opus-5-5", "claude-opus-4-8"])).toBe("claude-opus-4-8");
    expect(costliestModel(["claude-sonnet-5-5", null, "claude-sonnet-5-5"])).toBe("claude-sonnet-5-5");
    expect(costliestModel(["claude-opus-5-5", "claude-nowy-9"])).toBe("claude-nowy-9");
    expect(costliestModel([null, undefined])).toBeNull();
    const one = { inputTokens: 10, outputTokens: 2, cacheReadTokens: 3, cacheWriteTokens: 4 };
    expect(addUsage(one, one)).toEqual({ inputTokens: 20, outputTokens: 4, cacheReadTokens: 6, cacheWriteTokens: 8 });
  });

  it("miesiąc rozliczeniowy liczy się w Warszawie, nie w UTC", () => {
    // 31.10 23:30 UTC to już 1.11 00:30 w Warszawie
    expect(billingMonthStart(new Date("2026-10-31T23:30:00Z"))).toBe("2026-11-01");
    expect(billingQueryFrom(new Date("2026-11-12T18:00:00Z"))).toBe("2026-10-31T00:00:00.000Z");
    const rows = [
      row({ created_at: "2026-10-31T22:59:00Z", input_tokens: 1_000_000 }), // 31.10 23:59 w Warszawie — poprzedni miesiąc
      row({ created_at: "2026-10-31T23:30:00Z", input_tokens: 1_000_000 }), // już listopad
    ];
    expect(monthSpendPln(rows, { usdPln: 4, now })).toBeCloseTo(16, 6);
  });

  it("rezerwacja bez rozliczenia liczy się jak pełny zapas, nieudane żądanie z tokenów", () => {
    const rows = [
      row({ status: "reserved" }),
      row({ status: "failed", input_tokens: 100_000 }),
      row({ status: "completed", output_tokens: 50_000 }),
    ];
    expect(monthSpendPln(rows, { usdPln: 4, now })).toBeCloseTo(REQUEST_RESERVE_PLN + 0.4 * 4 + 1 * 4, 6);
  });

  it("kolejne żądanie rusza tylko, gdy mieści się pełny zapas", () => {
    expect(budgetStatus(0, 50)).toMatchObject({ ok: true, remainingPln: 50 });
    expect(budgetStatus(50 - REQUEST_RESERVE_PLN, 50).ok).toBe(true);
    expect(budgetStatus(50 - REQUEST_RESERVE_PLN + 0.01, 50).ok).toBe(false);
    expect(budgetStatus(80, 50)).toMatchObject({ ok: false, remainingPln: 0 });
  });
});

describe("redactPii", () => {
  it("wycina e-mail, telefon, PESEL, konto i sekrety", () => {
    const text =
      "Ania, ania.kowalska@example.com, tel. 600 700 800, +48 601-702-803, PESEL 90010112345, " +
      "konto 12 3456 7890 1234 5678 9012 3456, token: abcDEF123456xyz";
    const out = redactPii(text);
    expect(out).not.toMatch(/example\.com|600 700 800|601-702-803|90010112345|3456 7890|abcDEF/);
    expect(out).toContain("[EMAIL_USUNIETY]");
    expect(out).toContain("tel. [TELEFON_USUNIETY]");
    expect(out).toContain("[PESEL_USUNIETY]");
    expect(out).toContain("[KONTO_USUNIETE]");
    expect(out).toContain("[SEKRET_USUNIETY]");
  });

  it("zostawia liczby treningowe", () => {
    const text = "10 km w 48:30, tętno 152/171, 8 x 400 m po 1:32, 12 450 kroków, 2026-11-12, 100 200 300 m, 42195 m, 21097.5 m";
    expect(redactPii(text)).toBe(text);
  });
});

describe("narzędzia liczące", () => {
  const call = (name: string, input: unknown) => {
    const result = runAssistantTool(name, input);
    return { ok: result.ok, data: result.ok ? (JSON.parse(result.content) as Record<string, unknown>) : result.content };
  };

  it("każde narzędzie ma nazwę, opis i schemat obiektu", () => {
    expect(new Set(ASSISTANT_TOOLS.map((tool) => tool.name)).size).toBe(ASSISTANT_TOOLS.length);
    for (const tool of ASSISTANT_TOOLS) {
      expect(tool.name).toMatch(/^[a-z0-9_]{1,64}$/);
      expect(tool.description.length).toBeGreaterThan(40);
      expect(tool.inputSchema.type).toBe("object");
    }
  });

  it("tempo z czasu i dystansu — bez „4:60”", () => {
    expect(call("tempo_czas_dystans", { szukane: "tempo", dystans_km: 10, czas: "48:30" }).data).toMatchObject({ tempo_min_km: "4:51" });
    expect(call("tempo_czas_dystans", { szukane: "tempo", dystans_km: 10, czas: "49:59.7" }).data).toMatchObject({ tempo_min_km: "5:00" });
    expect(call("tempo_czas_dystans", { szukane: "czas", dystans_km: 21.0975, tempo: "5:00" }).data).toMatchObject({ czas: "1:45:29" });
    expect(call("tempo_czas_dystans", { szukane: "dystans", czas: "1:00:00", tempo: "6:00" }).data).toMatchObject({ dystans_km: 10 });
  });

  it("brak drugiej wartości albo zły czas wraca jako błąd narzędzia", () => {
    expect(call("tempo_czas_dystans", { szukane: "tempo", dystans_km: 10 })).toMatchObject({ ok: false });
    expect(call("tempo_czas_dystans", { szukane: "tempo", dystans_km: 10, czas: "szybko" })).toMatchObject({ ok: false });
    expect(call("tempo_czas_dystans", { szukane: "tempo", dystans_km: "dziesięć", czas: "50:00" })).toMatchObject({ ok: false });
    expect(call("nie_ma_takiego", {})).toMatchObject({ ok: false });
  });

  it("tempa treningowe z wyniku 10 km: T10K i strefy jak w aplikacji", () => {
    const { ok, data } = call("tempa_treningowe", { dystans: "10k", czas: "50:00" });
    expect(ok).toBe(true);
    const result = data as { tempo_10_km: string; strefy: { strefa: string; tempo_min_km: string }[] };
    expect(result.tempo_10_km).toBe("5:00");
    expect(result.strefy.map((zone) => zone.strefa)).toEqual(["E", "L", "Z2", "Q", "THM", "T10K", "T5K", "I", "R"]);
    expect(result.strefy.find((zone) => zone.strefa === "E")?.tempo_min_km).toBe("6:30–7:30");
    expect(result.strefy.find((zone) => zone.strefa === "T10K")?.tempo_min_km).toBe("5:00");
  });

  it("prognoza to przedział z dwóch metod i działa tylko w zakresie wzorów", () => {
    const { data } = call("prognoza_wyniku", { dystans_km: 10, czas: "50:00", cel_km: 21.0975 });
    const result = data as { przedzial_czasu: string; riegel: string };
    expect(result.riegel).toBe("1:50:19");
    expect(result.przedzial_czasu).toMatch(/^1:\d\d:\d\d–1:\d\d:\d\d$/);
    expect(call("prognoza_wyniku", { dystans_km: 10, czas: "50:00", cel_km: 100 })).toMatchObject({ ok: false });
  });

  it("strefy tętna: LTHR przed HRmax, bez danych błąd", () => {
    const fromLthr = call("strefy_tetna", { lthr: 172, hrmax: 190 }).data as { zrodlo: string; strefy: { strefa: string }[] };
    expect(fromLthr.zrodlo).toContain("LTHR");
    const fromMax = call("strefy_tetna", { hrmax: 190 }).data as { zrodlo: string; strefy: { strefa: string; do: number | null }[] };
    expect(fromMax.zrodlo).toBe("tętno maksymalne");
    expect(fromMax.strefy.find((zone) => zone.strefa === "E")?.do).toBe(143);
    expect(call("strefy_tetna", {})).toMatchObject({ ok: false });
  });

  it("zapotrzebowanie: BMR Mifflina, baza × 1,2, kroki i bieg", () => {
    const { data } = call("zapotrzebowanie_energii", { plec: "mezczyzna", masa_kg: 78, wzrost_cm: 180, wiek: 40, kroki: 8000, bieg_km: 10 });
    expect(data).toEqual({ przemiana_podstawowa_kcal: 1710, baza_kcal: 2052, kroki_kcal: 312, bieg_kcal: 702, razem_kcal: 3066 });
  });
});

describe("umowa żądania", () => {
  const base = {
    requestKey: "7f1c3c1e-5b7a-4a9e-9f0b-2f6a1d3c4b5a",
    mode: "athlete",
    context: "Podopieczny: Anna",
    instructions: null,
    messages: [{ role: "user", content: "Oceń tydzień." }],
  };

  it("przyjmuje poprawne żądanie", () => {
    expect(chatRequestSchema.safeParse(base).success).toBe(true);
  });

  it("odrzuca rozmowę zakończoną odpowiedzią, pustą treść, obce pola obrazu i za długi kontekst", () => {
    const bad = [
      { ...base, messages: [...base.messages, { role: "assistant", content: "Ok" }] },
      { ...base, messages: [{ role: "user", content: "   " }] },
      { ...base, messages: [{ role: "user", content: "x", images: [{ mediaType: "image/svg+xml", data: "AAAA" }] }] },
      { ...base, messages: [{ role: "user", content: "x", images: [{ mediaType: "image/png", data: "<script>" }] }] },
      { ...base, context: "x".repeat(AI_LIMITS.maxContextChars + 1) },
      {
        ...base,
        messages: [
          ...Array.from({ length: 4 }, () => [
            { role: "user", content: "x".repeat(AI_LIMITS.maxMessageChars) },
            { role: "assistant", content: "x".repeat(AI_LIMITS.maxMessageChars) },
          ]).flat(),
          { role: "user", content: "koniec" },
        ],
      },
      { ...base, requestKey: "nie-uuid" },
      { ...base, mode: "admin" },
    ];
    for (const request of bad) expect(chatRequestSchema.safeParse(request).success).toBe(false);
  });

  it("obrazy tylko przy wiadomości użytkownika", () => {
    const request = {
      ...base,
      messages: [
        { role: "user", content: "a" },
        { role: "assistant", content: "b", images: [{ mediaType: "image/png", data: "AAAA" }] },
        { role: "user", content: "c" },
      ],
    };
    expect(chatRequestSchema.safeParse(request).success).toBe(false);
  });

  it("zdarzenia strumienia mają znany kształt", () => {
    expect(chatEventSchema.safeParse({ type: "text", text: "Cześć" }).success).toBe(true);
    expect(chatEventSchema.safeParse({ type: "error", code: "AI_BUDGET" }).success).toBe(true);
    expect(chatEventSchema.safeParse({ type: "error", code: "COKOLWIEK" }).success).toBe(false);
  });

  it("historia: ostatnie wiadomości, zawsze od użytkownika", () => {
    const history = Array.from({ length: 9 }, (_, i) => ({ role: i % 2 === 0 ? ("user" as const) : ("assistant" as const), n: i, content: "x".repeat(10) }));
    expect(trimHistory(history, { maxMessages: 4 }).map((m) => m.n)).toEqual([6, 7, 8]);
    expect(trimHistory(history)).toHaveLength(9);
    expect(trimHistory([])).toEqual([]);
    // limit łącznej długości: 25 znaków mieści 2 wiadomości, ale przedostatnia to odpowiedź — zaczynamy od użytkownika
    expect(trimHistory(history, { maxChars: 25 }).map((m) => m.n)).toEqual([8]);
    expect(trimHistory(history, { maxChars: 35 }).map((m) => m.n)).toEqual([6, 7, 8]);
    // ostatnia wiadomość zostaje nawet wtedy, gdy sama przekracza limit
    expect(trimHistory(history, { maxChars: 5 }).map((m) => m.n)).toEqual([8]);
  });
});

describe("instrukcje i kontekst", () => {
  const card: AthleteCard = {
    name: "Anna Kowalska",
    birth_year: 1990,
    sex: "female",
    weight_kg: 58.5,
    height_cm: 168,
    hrmax: 186,
    lthr: null,
    goal: "Półmaraton poniżej 1:50",
    notes: "10 km 48:30 (IX 2026). Biega 4 razy w tygodniu.",
    ai_consent_on: "2026-11-12",
  };

  it("do AI idzie samo imię, wiek i dane z karty", () => {
    const text = athleteContext(card, "2026-11-12");
    expect(text).toContain("Podopieczny: Anna");
    expect(text).not.toContain("Kowalska");
    expect(text).toContain("Wiek: 36 lat");
    expect(text).toContain("Tętno maksymalne: 186");
    expect(text).not.toContain("LTHR");
    expect(text).toContain("Półmaraton poniżej 1:50");
    expect(athleteFirstName("  Jan   Nowak ")).toBe("Jan");
  });

  it("sesja AI dopiero po zgodzie podopiecznego", () => {
    expect(athleteAiAllowed(card)).toBe(true);
    expect(athleteAiAllowed({ ai_consent_on: null })).toBe(false);
    expect(athleteAiAllowed({ ai_consent_on: "" })).toBe(false);
  });

  it("część stała nie zależy od danych rozmowy, zmienna zawiera instrukcje, datę i dane", () => {
    const a = systemPrompt({ mode: "athlete", instructions: "Pisz krótko.", context: "Podopieczny: Anna", today: "2026-11-12" });
    const b = systemPrompt({ mode: "athlete", instructions: null, context: "", today: "2026-11-13" });
    expect(a.stable).toBe(b.stable);
    expect(a.stable).toContain("wyłącznie z wyników narzędzi");
    expect(a.session).toContain("Pisz krótko.");
    expect(a.session).toContain("2026-11-12");
    expect(a.session).toContain("Podopieczny: Anna");
    expect(b.session).toContain("Brak danych");
    expect(systemPrompt({ mode: "assistant", instructions: null, context: "", today: "2026-11-12" }).stable).not.toBe(a.stable);
  });
});

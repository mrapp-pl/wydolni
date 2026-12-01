// Progi i listy bramek kontrolera. Zmiana progu = decyzja redakcji (wpis w notatce sesji).

export const RULES = {
  /** Cytat w cudzysłowie albo bloku `>` — najwyżej tyle słów (art. 29 pr. aut., „bardzo krótkie fragmenty”). */
  maxQuoteWords: 15,
  /** Podobieństwo sekcji szkicu do odcisku źródła (udział wspólnych 5-gramów słów). */
  similarityError: 0.25,
  similarityWarn: 0.12,
  /** Najdłuższy ciąg słów przepisany dosłownie (poza cytatem w cudzysłowie). */
  copiedRunError: 12,
  copiedRunWarn: 9,
  /** Śródtytuł zbyt podobny do tytułu źródła (Jaccard słów). */
  headingSimilarityError: 0.6,
  /** „Bez systematycznego lustra”: linków do jednego portalu we wpisie. */
  maxLinksPerPortal: 3,
  /** Meta description (Google ucina ok. 160 znaków). */
  summaryWarnLength: 160,
  titleWarnLength: 70,
  /** Własne domeny, z których wolno wstawiać obrazy (inne → błąd: zero cudzych zdjęć). */
  ownImageHosts: ["wydolni.app", "wydolni.pl", "wydolni.com"],
} as const;

/**
 * Słowa i zwroty zakazane — kategoria medyczna (twierdzenia o leczeniu, zapobieganiu urazom, cudownych efektach).
 * Wyrażenia regularne na tekście małymi literami. Kontuzja jako fakt („wrócił po kontuzji”) jest dozwolona.
 */
const word = (source: string) => new RegExp(String.raw`(?<![\p{L}\p{N}])(?:${source})(?![\p{L}\p{N}])`, "u");
const L = String.raw`\p{L}*`;

export const FORBIDDEN_MEDICAL: { pattern: RegExp; reason: string }[] = [
  { pattern: word(String.raw`(?:wy|u)?lecz(?:y|ą|yć|ymy|ąc${L}|nicz${L})`), reason: "twierdzenie o leczeniu" },
  { pattern: word(String.raw`leczeni${L}`), reason: "twierdzenie o leczeniu" },
  { pattern: word(String.raw`terapeutyczn${L}|terapi${L}`), reason: "terapia" },
  { pattern: word(String.raw`diagnoz${L}|zdiagnozuj${L}`), reason: "diagnozowanie" },
  {
    pattern: word(String.raw`(?:zapobiega|zapobiegnie|chroni|chronią|eliminuje)(?:\s+przed)?\s+(?:kontuzj|uraz|zapaleni)${L}`),
    reason: "obietnica zapobiegania urazom",
  },
  { pattern: word(String.raw`gwarantuj${L}\s+(?:zdrowi|wynik|rekord|brak)${L}`), reason: "obietnica efektu" },
  { pattern: word(String.raw`cudown${L}|detoks${L}|oczyszcza${L}\s+organizm${L}`), reason: "twierdzenie paramedyczne" },
  { pattern: word(String.raw`(?:spala|spalanie|spalać)\s+tłuszcz${L}`), reason: "obietnica odchudzania" },
  { pattern: word(String.raw`lekarstw${L}|lek na|dawkowani${L}|dawk[aęi] leku`), reason: "porada lekowa" },
  { pattern: word(String.raw`zastępuje\s+(?:lekarza|leczenie|fizjoterapeut${L})`), reason: "zastępowanie porady lekarza" },
];

/** Tokeny botów AI: gdy robots.txt je blokuje, traktujemy to jako zastrzeżenie TDM (art. 26³ pr. aut.) i nie pobieramy. */
export const AI_AGENT_TOKENS = [
  "ClaudeBot",
  "Claude-User",
  "Claude-SearchBot",
  "Claude-Web",
  "anthropic-ai",
  "GPTBot",
  "Google-Extended",
  "CCBot",
] as const;

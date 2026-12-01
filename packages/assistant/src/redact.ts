// Minimalizacja danych przed wysłaniem do dostawcy AI (docs/baza-wiedzy/07-ai.md § 2): z tekstu wycinamy
// identyfikatory, których asystent treningowy nigdy nie potrzebuje — e-mail, telefon, PESEL, numer konta, sekrety.
// Kolejność ma znaczenie: numery kont przed PESEL-em, żeby 26 cyfr nie zostało zjedzone częściowo.
// Liczby treningowe (dystans w metrach, tętno, czasy, kroki) mają zostać nietknięte — pilnują tego testy.

type Replacement = string | ((match: string) => string);

const REDACTION_PATTERNS: ReadonlyArray<[RegExp, Replacement]> = [
  [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[EMAIL_USUNIETY]"],
  // NRB: 26 cyfr w grupach 2 + 6×4 (ze spacjami, myślnikami albo ciągiem), opcjonalnie z PL
  [/(?<![\w-])(?:PL\s?)?\d{2}(?:[ -]?\d{4}){6}(?![\w-])/gi, "[KONTO_USUNIETE]"],
  // PESEL: dokładnie 11 cyfr (nie fragment dłuższej liczby, nie po plusie)
  [/(?<![+\d])\d{11}(?!\d)/g, "[PESEL_USUNIETY]"],
  // Telefon z prefiksem kraju
  [/(?<!\w)\+48[ -]?\d{3}[ -]?\d{3}[ -]?\d{3}(?!\d)/g, "[TELEFON_USUNIETY]"],
  // Telefon rozpoznany po słowie obok („tel. 600 700 800”, „kom: 600700800”)
  [
    /\b(tel(?:efon)?|kom(?:órka)?|kontakt|nr\s+tel)(\.?:?\s*)\d{3}[ -]?\d{3}[ -]?\d{3}(?!\d)/gi,
    (match) => match.replace(/\d{3}[ -]?\d{3}[ -]?\d{3}$/, "[TELEFON_USUNIETY]"),
  ],
  [/\b(?:sk|api|key|token|secret)[-_][A-Za-z0-9_-]{12,}\b/gi, "[SEKRET_USUNIETY]"],
  [/\b(authorization|api[_-]?key|token|secret|password|has[łl]o)\s*[:=]\s*(?:(?:Bearer|Basic)\s+)?\S+/gi, "$1=[SEKRET_USUNIETY]"],
];

/** Tekst bez danych kontaktowych i identyfikatorów. Nie zmienia niczego poza dopasowanymi fragmentami. */
export function redactPii(text: string): string {
  let out = text;
  for (const [pattern, replacement] of REDACTION_PATTERNS) {
    out = typeof replacement === "string" ? out.replace(pattern, replacement) : out.replace(pattern, replacement);
  }
  return out;
}

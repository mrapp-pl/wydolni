// Tekst z HTML tylko w pamięci roboczej (do odcisku n-gramów) — nigdy nie zapisujemy go na dysk.

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  bdquo: "„",
  rdquo: "”",
  ldquo: "“",
  rsquo: "’",
  lsquo: "‘",
  laquo: "«",
  raquo: "»",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const n = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

/** Główny tekst strony: `<article>`/`<main>` gdy są, bez skryptów, stylów, nawigacji i stopek. */
export function htmlToText(html: string): string {
  const scope =
    /<article[\s>][\s\S]*?<\/article>/i.exec(html)?.[0] ?? /<main[\s>][\s\S]*?<\/main>/i.exec(html)?.[0] ?? html;
  return decodeEntities(
    scope
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(script|style|noscript|svg|nav|footer|header|form|iframe)[\s>][\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t ]+/g, " ")
    .replace(/ *\n\s*/g, "\n")
    .trim();
}

/** Zastrzeżenie TDM w samej stronie: `<meta name="tdm-reservation" content="1">`. */
export function hasTdmMetaReservation(html: string): boolean {
  return /<meta[^>]+name=["']tdm-reservation["'][^>]+content=["']1["']/i.test(html) ||
    /<meta[^>]+content=["']1["'][^>]+name=["']tdm-reservation["']/i.test(html);
}

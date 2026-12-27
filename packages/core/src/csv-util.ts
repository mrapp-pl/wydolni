// Shared CSV helpers for the import mappers (nutrition, wellness). Pure, no I/O. Not part of the public index.

import { warsawLocalDate } from "./activity-model";
import { isIsoDate } from "./calendar";

/** Małe litery, bez polskich znaków i interpunkcji — porównanie nagłówków i pór posiłku. */
export function norm(value: string): string {
  return value
    .replace(/^﻿/, "")
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function detectDelimiter(headerLine: string): ";" | "," | "\t" {
  const count = (ch: string) => {
    let n = 0;
    let quoted = false;
    for (const c of headerLine) {
      if (c === '"') quoted = !quoted;
      else if (c === ch && !quoted) n++;
    }
    return n;
  };
  const semi = count(";");
  const tab = count("\t");
  const comma = count(",");
  if (semi >= tab && semi >= comma && semi > 0) return ";";
  if (tab >= comma && tab > 0) return "\t";
  return ",";
}

/** Rozbija tekst CSV na wiersze pól (cudzysłowy, "" jako cudzysłów, nowe linie w polach). */
export function splitRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i] as string;
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** Liczba z przecinkiem lub kropką dziesiętną; null = pusta, NaN = niepoprawna. */
export function parseNumber(raw: string): number | null {
  const t = raw.trim().replace(/\s/g, "").replace(/(kcal|kj|g)$/i, "");
  if (t === "") return null;
  if (!/^-?\d+([.,]\d+)?$/.test(t)) return Number.NaN;
  return Number(t.replace(",", "."));
}

/** Dzień z `YYYY-MM-DD`, `DD.MM.YYYY` lub `DD/MM/YYYY` (europejska kolejność); znacznik czasu ze strefą → dzień w Europe/Warsaw. */
export function parseDay(raw: string): string | null {
  const t = raw.trim();
  let iso: string | null = null;
  const a = /^(\d{4})-(\d{2})-(\d{2})(?:[T ].*)?$/.exec(t);
  const b = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(t);
  // A timestamp with a zone (`…T23:30:00Z`, `+01:00`) belongs to its Warsaw day, not to the date written in it.
  if (a && /(Z|[+-]\d{2}(:?\d{2})?)$/i.test(t) && /[T ]\d{2}:\d{2}/.test(t)) {
    try {
      iso = warsawLocalDate(t.replace(" ", "T"));
    } catch {
      return null;
    }
  } else if (a) iso = `${a[1]}-${a[2]}-${a[3]}`;
  else if (b) iso = `${b[3]}-${(b[2] ?? "").padStart(2, "0")}-${(b[1] ?? "").padStart(2, "0")}`;
  return iso !== null && isIsoDate(iso) ? iso : null;
}


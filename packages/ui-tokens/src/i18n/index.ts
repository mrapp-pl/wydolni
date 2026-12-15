// Lekki helper tłumaczeń bez zależności: klucze z kropką sprawdzane przez TypeScript,
// wstawki {nazwa} i liczebniki przez Intl.PluralRules. Wspólny dla web (serwer i klient) i mobile.

import { pl } from "./pl";

export type Locale = "pl";
export const defaultLocale: Locale = "pl";

type Plural = { one: string; few: string; many: string; other: string };

/** Tłumaczenie innego języka musi mieć ten sam kształt co `pl` (teksty dowolne). */
export type Messages = Widen<typeof pl>;
type Widen<T> = T extends string ? string : { [K in keyof T]: Widen<T[K]> };

type Join<K extends string, P extends string> = P extends "" ? K : `${P}.${K}`;
type KeysOf<T, Leaf, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends Leaf
    ? Join<K, P>
    : T[K] extends string | Plural
      ? never
      : KeysOf<T[K], Leaf, Join<K, P>>;
}[keyof T & string];

/** Klucz zwykłego tekstu, np. `"nav.today"`. */
export type MessageKey = KeysOf<typeof pl, string>;
/** Klucz tekstu z liczebnikiem, np. `"units.workouts"`. */
export type PluralKey = KeysOf<typeof pl, Plural>;
export type Params = Record<string, string | number>;

const catalogs: Record<Locale, Messages> = { pl };

function lookup(messages: Messages, key: string): unknown {
  let node: unknown = messages;
  for (const part of key.split(".")) {
    node = typeof node === "object" && node !== null ? (node as Record<string, unknown>)[part] : undefined;
  }
  return node;
}

/** Decimal separator of a UI locale (Polish: comma). Only for plain numbers passed as params, never for pre-formatted strings. */
const DECIMAL: Record<Locale, string> = { pl: "," };

/**
 * A number param that is not an integer is written with the locale's decimal separator ("21,6 km", not "21.6 km").
 * Rounding stays with the caller (core helpers); this only fixes the separator. Integers and strings are unchanged.
 */
export function formatParam(value: string | number, locale: Locale = defaultLocale): string {
  if (typeof value !== "number" || !Number.isFinite(value) || Number.isInteger(value)) return String(value);
  return String(value).replace(".", DECIMAL[locale]);
}

const interpolate = (text: string, params: Params | undefined, locale: Locale) =>
  params
    ? text.replace(/\{(\w+)\}/g, (match, name: string) => {
        const value = params[name];
        return value === undefined || value === null ? match : formatParam(value, locale);
      })
    : text;

/** Tworzy funkcje t()/tp() dla języka. Brakujący klucz zwraca sam klucz (widać go w UI, nie wywraca ekranu). */
export function createTranslator(locale: Locale = defaultLocale) {
  const messages = catalogs[locale];
  const rules = typeof Intl !== "undefined" && "PluralRules" in Intl ? new Intl.PluralRules(locale) : null;

  function t(key: MessageKey, params?: Params): string {
    const value = lookup(messages, key);
    return typeof value === "string" ? interpolate(value, params, locale) : key;
  }

  function tp(key: PluralKey, count: number, params?: Params): string {
    const forms = lookup(messages, key) as Plural | undefined;
    if (!forms) return key;
    const category = (rules?.select(count) ?? "other") as keyof Plural;
    return interpolate(forms[category] ?? forms.other, { count, ...params }, locale);
  }

  return { locale, t, tp };
}

/** Domyślny tłumacz (PL). Gdy dojdzie EN, aplikacje wezmą język z ustawień i użyją createTranslator. */
export const { t, tp } = createTranslator();

/** One line of the streak explainer sheet: `rule`, `shieldUsed` and `shieldNone` carry a number of weeks (plural), the rest are plain text. */
export function streakExplainText(line: string, weeks: number): string {
  const key = `dashboard.tiles.streak.explain.${line}`;
  return line === "rule" || line === "shieldUsed" || line === "shieldNone" ? tp(key as PluralKey, weeks) : t(key as MessageKey);
}

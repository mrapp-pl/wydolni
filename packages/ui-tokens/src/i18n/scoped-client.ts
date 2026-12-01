// Tłumacz dla komponentów klienckich, który dostaje z serwera TYLKO potrzebne teksty (#1347).
// Nie importuje słownika `pl` (tylko typy), więc nie ciągnie ~77 KB gzip do paczki strony.
import type { MessageKey, Params } from "./index";

export type ScopedMessages = { readonly [key: string]: string | ScopedMessages };

const interpolate = (text: string, params?: Params) =>
  params ? text.replace(/\{(\w+)\}/g, (match, name: string) => String(params[name] ?? match)) : text;

/** Zwraca `t()` o tej samej sygnaturze co globalne, ale czytającą z przekazanego poddrzewa tekstów. */
export function createScopedT(messages: ScopedMessages) {
  return function t(key: MessageKey, params?: Params): string {
    let node: string | ScopedMessages | undefined = messages;
    for (const part of key.split(".")) {
      node = typeof node === "object" ? node[part] : undefined;
    }
    return typeof node === "string" ? interpolate(node, params) : key;
  };
}

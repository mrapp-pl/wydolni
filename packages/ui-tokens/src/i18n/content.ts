// Teksty tylko-serwerowe (PL): długie opisy, które nie mogą trafić do paczki klienta (#860).
// Importuj WYŁĄCZNIE w komponentach serwerowych, funkcjach serwerowych i testach — nigdy w pliku z "use client"
// (pilnuje tego test w apps/web). Krótkie teksty interfejsu zostają w `t()` z "./index".

import { plCalcContent } from "./pl-calc-content";
import { plGuides } from "./pl-guides";
import { plPlanVariants } from "./pl-plan-variants";
import { plPlans } from "./pl-plans";

export const serverContent = { calc: plCalcContent, guides: plGuides, plans: plPlans, planVariants: plPlanVariants } as const;

type Join<K extends string, P extends string> = P extends "" ? K : `${P}.${K}`;
type Keys<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string ? Join<K, P> : Keys<T[K], Join<K, P>>;
}[keyof T & string];

/** Klucz tekstu serwerowego, np. `"calc.calculators.tenPace.method"`, `"calc.faq.tenPace.q1"` albo `"guides.hub.title"`. */
export type ContentKey = Keys<typeof serverContent>;

export type ContentParams = Record<string, string | number>;

/** Tekst tylko-serwerowy; wstawki `{nazwa}` jak w `t()`. Brakujący klucz zwraca sam klucz (widać go w UI i w testach). */
export function tc(key: ContentKey, params?: ContentParams): string {
  let node: unknown = serverContent;
  for (const part of key.split(".")) {
    node = typeof node === "object" && node !== null ? (node as Record<string, unknown>)[part] : undefined;
  }
  if (typeof node !== "string") return key;
  return params ? node.replace(/\{(\w+)\}/g, (match, name: string) => String(params[name] ?? match)) : node;
}

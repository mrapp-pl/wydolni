// FAQ kalkulatorów: teksty w pl-calc.ts pod kluczem calc.faq.<id>.q1..q3 / a1..a3.
// Jedno źródło dla widocznej sekcji i JSON-LD (FAQPage), żeby oba były identyczne.

import { tc } from "@wydolni/ui-tokens/i18n/content";
import type { CalcId } from "./registry";

export interface FaqItem {
  q: string;
  a: string;
}

export function calcFaq(id: CalcId): FaqItem[] {
  return ([1, 2, 3] as const).map((n) => ({
    q: tc(`calc.faq.${id}.q${n}`),
    a: tc(`calc.faq.${id}.a${n}`),
  }));
}

export type ToolFaqId =
  | "paceBand"
  | "runWalk"
  | "metronome"
  | "intervalTimer"
  | "intervalTimes"
  | "paceGroups"
  | "startCard"
  | "startBag"
  | "daylightTable"
  | "outline"
  | "groupSession";

/** FAQ pod narzędziami (/narzedzia/<slug>): teksty w pl-calc-content.ts pod `calc.toolFaq.<id>`. */
export function toolFaq(id: ToolFaqId): FaqItem[] {
  return ([1, 2, 3] as const).map((n) => ({
    q: tc(`calc.toolFaq.${id}.q${n}`),
    a: tc(`calc.toolFaq.${id}.a${n}`),
  }));
}

export function faqJsonLd(items: FaqItem[]) {
  return {
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

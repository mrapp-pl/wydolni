"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { t } from "@wydolni/ui-tokens/i18n";
import { nextStepsFor } from "@/lib/tool-next";
import { CalcSuggestLink } from "./CalcSuggestLink";

/** „Co dalej?” pod każdym narzędziem /narzedzia/<slug>: 2–3 powiązane linki + „Zaproponuj kalkulator”. Nie drukuje się. */
export function ToolNextSteps() {
  const steps = nextStepsFor(usePathname());
  if (!steps) return null;
  return (
    <nav aria-labelledby="tool-next-heading" className="flex max-w-prose flex-col gap-1 print:hidden">
      <h2 id="tool-next-heading" className="text-lg font-semibold text-ink">
        {t("calc.toolNext.title")}
      </h2>
      <ul className="flex flex-col">
        {steps.map(({ id, href }) => (
          <li key={id}>
            <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
              {t(`calc.toolNext.${id}`)}
            </Link>
          </li>
        ))}
      </ul>
      <CalcSuggestLink />
    </nav>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { nextStepsFor, type NextId } from "@/lib/tool-next";

/** „Co dalej?” pod każdym narzędziem /narzedzia/<slug>: 2–3 powiązane linki + „Zaproponuj kalkulator”. Nie drukuje się. */
// Texts and the suggest link come from the server layout: importing `t` here would ship the whole dictionary to the browser.
export function ToolNextSteps({ title, labels, children }: { title: string; labels: Record<NextId, string>; children?: ReactNode }) {
  const steps = nextStepsFor(usePathname());
  if (!steps) return null;
  return (
    <nav aria-labelledby="tool-next-heading" className="flex max-w-prose flex-col gap-1 print:hidden">
      <h2 id="tool-next-heading" className="text-lg font-semibold text-ink">
        {title}
      </h2>
      <ul className="flex flex-col">
        {steps.map(({ id, href }) => (
          <li key={id}>
            <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
              {labels[id]}
            </Link>
          </li>
        ))}
      </ul>
      {children}
    </nav>
  );
}

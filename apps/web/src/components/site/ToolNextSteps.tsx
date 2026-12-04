"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Card } from "@/components/ui/Card";
import { nextStepsFor, type NextId } from "@/lib/tool-next";

/**
 * „Co dalej?” pod każdym narzędziem /narzedzia/<slug>: 2–3 powiązane linki. Nie drukuje się.
 * Teksty przychodzą z serwera (props), żeby katalog tłumaczeń nie trafił do paczki klienta i nie przekraczał budżetu JS.
 */
export function ToolNextSteps({
  title,
  labels,
  children,
}: {
  title: string;
  labels: Record<NextId, string>;
  children?: React.ReactNode;
}) {
  const steps = nextStepsFor(usePathname());
  if (!steps) return null;
  return (
    <Card as="nav" aria-labelledby="tool-next-heading" className="flex max-w-prose flex-col gap-2 print:hidden">
      <h2 id="tool-next-heading" className="text-lg font-semibold text-ink">
        {title}
      </h2>
      <ul className="flex flex-wrap gap-2">
        {steps.map(({ id, href }) => (
          <li key={id}>
            <Link href={href} className="inline-flex min-h-11 items-center rounded-control border border-line px-4 font-semibold text-accent hover:border-accent">
              {labels[id]}
            </Link>
          </li>
        ))}
      </ul>
      {children}
    </Card>
  );
}

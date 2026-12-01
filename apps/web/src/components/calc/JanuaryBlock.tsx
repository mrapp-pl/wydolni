"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { todayLocal } from "@wydolni/core/calendar";
import { isJanuaryBlockSeason } from "@wydolni/core/resolution-plan";

const subscribeNever = () => () => undefined;

type Props = {
  today?: string;
  title: string;
  lead: string;
  links: readonly { href: string; label: string }[];
};

/** Blok „Na styczeń” na liście kalkulatorów (15.12–31.01). Data po stronie klienta — strona zostaje statyczna. */
export function JanuaryBlock({ today, title, lead, links }: Props) {
  const day = useSyncExternalStore(subscribeNever, () => today ?? todayLocal(), () => today ?? null);
  if (!day || !isJanuaryBlockSeason(day)) return null;
  return (
    <section aria-labelledby="na-styczen" className="flex flex-col gap-2">
      <h2 id="na-styczen" className="text-lg font-semibold text-ink">
        {title}
      </h2>
      <p className="text-md text-ink">{lead}</p>
      <ul className="flex flex-col gap-1 text-md">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

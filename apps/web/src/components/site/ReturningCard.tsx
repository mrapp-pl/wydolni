"use client";

import { useEffect, useState } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { returningTargets, type ReturningTargets } from "@/lib/returning";

// Teksty z propsów (strona główna jest serwerowa): komponent kliencki nie ciągnie słownika do paczki (#962).
/** Skrót powrotu na stronie głównej: tylko gdy na tym urządzeniu jest już plan albo dziennik (nic nie jest wysyłane). */
export function ReturningCard({ title, plan, journal }: { title: string; plan: string; journal: string }) {
  const [targets, setTargets] = useState<ReturningTargets | null>(null);

  useEffect(() => {
    const found = returningTargets((key) => window.localStorage.getItem(key));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage dostępny dopiero po montażu
    if (found.plan || found.journal) setTargets(found);
  }, []);

  if (!targets) return null;
  return (
    <section aria-labelledby="returning-title" className="flex flex-col gap-3 pb-8">
      <h2 id="returning-title" className="text-lg font-semibold text-ink">
        {title}
      </h2>
      <div className="flex flex-wrap gap-3">
        {targets.plan ? <ButtonLink href="/app/plan">{plan}</ButtonLink> : null}
        {targets.journal ? (
          <ButtonLink href="/app/dziennik" variant={targets.plan ? "secondary" : "primary"}>
            {journal}
          </ButtonLink>
        ) : null}
      </div>
    </section>
  );
}

"use client";

import { useId } from "react";
import { SHORTLIST_MAX } from "@wydolni/core/race-shortlist";
import { createScopedT, type ScopedMessages } from "@wydolni/ui-tokens/i18n/scoped-client";
import { useMyRaces } from "@/lib/race-shortlist-store";

/**
 * „Zapisz w moich startach” (#598): przełącznik na karcie startu i na stronie startu. Zapis tylko w tej przeglądarce.
 * `messages` = pickMessages(["starty.shortlist"]).
 */
export function RaceStarButton({ id, name, messages, className = "" }: { id: string; name: string; messages: ScopedMessages; className?: string }) {
  const t = createScopedT(messages);
  const { ids, toggle } = useMyRaces();
  const fullId = useId();
  const saved = ids.includes(id);
  const blocked = !saved && ids.length >= SHORTLIST_MAX;
  return (
    <span className={`inline-flex flex-col items-start ${className}`}>
      <button
        type="button"
        aria-pressed={saved}
        disabled={blocked}
        onClick={() => toggle(id)}
        aria-label={t("starty.shortlist.toggleFor", { name })}
        aria-describedby={blocked ? fullId : undefined}
        className="inline-flex min-h-11 min-w-11 items-center gap-2 rounded-control text-sm font-semibold text-accent underline underline-offset-2 disabled:opacity-60"
      >
        <span aria-hidden="true">{saved ? "★" : "☆"}</span>
        {t("starty.shortlist.toggle")}
      </button>
      {blocked ? (
        <span id={fullId} className="text-sm text-muted">{t("starty.shortlist.full")}
        </span>
      ) : null}
    </span>
  );
}

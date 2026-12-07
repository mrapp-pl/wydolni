"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { changelogUpdatedAt, hasUnseenChangelog } from "@wydolni/core/changelog";
import { CHANGELOG } from "@wydolni/core/changelog.data";
import { t } from "@wydolni/ui-tokens/i18n";
import { CARD_SURFACE } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { TAB_PRESSED } from "@/components/ui/card-link";

export const WHATS_NEW_KEY = "wydolni.changelog.seen";

/** Ostatnio zobaczona data; `undefined` = pamięć zablokowana, `null` = brak zapisu. */
function readSeen(): string | null | undefined {
  try {
    return window.localStorage.getItem(WHATS_NEW_KEY);
  } catch {
    return undefined;
  }
}

/** Zapamiętuje, że użytkownik zobaczył listę zmian do `date`; bez dostępu do pamięci — po cichu nic. */
function writeSeen(date: string) {
  try {
    window.localStorage.setItem(WHATS_NEW_KEY, date);
  } catch {
    /* pamięć zablokowana: kropka i tak się nie pokazuje */
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

/** Kropka „nowości”: tylko gdy pamięć działa i najnowszy wpis jest nowszy niż ostatnia wizyta (bez pamięci albo na serwerze — bez kropki). */
export function useHasNewChanges(): { show: boolean; markSeen: () => void } {
  const newest = changelogUpdatedAt(CHANGELOG);
  const [dismissed, setDismissed] = useState(false);
  const seen = useSyncExternalStore(subscribe, readSeen, () => undefined);
  return {
    show: !dismissed && seen !== undefined && hasUnseenChangelog(newest, seen),
    markSeen: () => {
      if (newest) writeSeen(newest);
      setDismissed(true);
    },
  };
}

/** „Co nowego” i „Plan rozwoju” w panelu: linki do istniejących stron publicznych, z kropką przy nowych wpisach. */
export function WhatsNewLinks({ className }: { className?: string }) {
  const { show, markSeen } = useHasNewChanges();
  const items = [
    { href: "/zmiany", label: t("panel.more.whatsNew.changes"), lead: t("panel.more.whatsNew.changesLead"), dot: show, onClick: markSeen },
    { href: "/roadmapa", label: t("panel.more.whatsNew.roadmap"), lead: t("panel.more.whatsNew.roadmapLead"), dot: false, onClick: undefined },
  ];
  return (
    <section aria-label={t("panel.more.whatsNew.title")} className={["flex flex-col gap-2", className].filter(Boolean).join(" ")}>
      <ul className={`${CARD_SURFACE} overflow-hidden`}>
        {items.map((item) => (
          <li key={item.href} className="border-t border-line first:border-t-0">
            <Link
              href={item.href}
              onClick={item.onClick}
              className={`flex min-h-12 items-center gap-3 px-4 py-2 text-ink hover:bg-zebra ${TAB_PRESSED}`}
            >
              <span className="flex flex-1 flex-col">
                <span className="text-md font-medium">
                  {item.label}
                  {item.dot ? (
                    <>
                      <span aria-hidden="true" className="ml-2 inline-block size-2 rounded-full bg-accent align-middle" />
                      <span className="sr-only"> — {t("panel.more.whatsNew.newDot")}</span>
                    </>
                  ) : null}
                </span>
                <span className="text-sm text-muted">{item.lead}</span>
              </span>
              <Icon name="chevronRight" size={18} className="text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Wersja do bocznego menu (szeroki ekran): dwa zwykłe linki pod grupami modułów. */
export function WhatsNewSidebarLinks() {
  const { show, markSeen } = useHasNewChanges();
  const cls = "flex min-h-9 items-center gap-2 rounded-control px-2.5 text-sm font-medium text-muted hover:bg-lane hover:text-ink pointer-coarse:min-h-11";
  return (
    <div className="flex flex-col gap-0.5">
      <Link href="/zmiany" onClick={markSeen} className={cls}>
        {t("panel.more.whatsNew.changes")}
        {show ? (
          <>
            <span aria-hidden="true" className="inline-block size-2 rounded-full bg-accent" />
            <span className="sr-only"> — {t("panel.more.whatsNew.newDot")}</span>
          </>
        ) : null}
      </Link>
      <Link href="/roadmapa" className={cls}>
        {t("panel.more.whatsNew.roadmap")}
      </Link>
    </div>
  );
}

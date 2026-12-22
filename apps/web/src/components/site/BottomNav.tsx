"use client";

import Link from "next/link";
import { TAB_PRESSED } from "@/components/ui/card-link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { isCurrentPath } from "@wydolni/core/nav-path";
import { Icon, type IconName } from "@/components/ui/Icon";
import { ABOVE_BOTTOM_NAV } from "@/components/ui/layout";

export type BottomNavItem = { href: string; label: string; icon: IconName };
export type SheetItem = { href: string; label: string; account?: boolean; group?: string };

const TAB = `${TAB_PRESSED} flex min-h-14 w-full min-w-0 flex-col items-center justify-center gap-0.5 text-[0.75rem] min-[360px]:text-[0.8125rem]`;

/**
 * Dolny pasek strony publicznej na telefonie (ux-kierunek §6): cztery huby + „Więcej”.
 * „Więcej” to <details> (działa bez JS); key={pathname} zamyka arkusz po przejściu na inną stronę.
 * Teksty z serwera (SiteHeader/layout), żeby pasek nie ciągnął słownika do przeglądarki.
 */
export function BottomNav({
  label,
  moreLabel,
  sheetTitle,
  tabs,
  sheet,
}: {
  label: string;
  moreLabel: string;
  sheetTitle: string;
  tabs: BottomNavItem[];
  sheet: SheetItem[];
}) {
  const pathname = usePathname();
  const ref = useRef<HTMLDetailsElement>(null);
  const current = (href: string) => pathname !== null && isCurrentPath(pathname, href);
  const moreActive = sheet.some((item) => current(item.href));

  // Escape zamyka arkusz i oddaje fokus przyciskowi; kliknięcie poza nim też go zamyka.
  useEffect(() => {
    const close = (returnFocus: boolean) => {
      const el = ref.current;
      if (!el?.open) return;
      el.open = false;
      if (returnFocus) el.querySelector("summary")?.focus();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close(true);
    };
    const onPointer = (event: PointerEvent) => {
      if (ref.current && event.target instanceof Node && !ref.current.contains(event.target)) close(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, []);

  return (
    <nav
      aria-label={label}
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] wide:hidden print:hidden"
    >
      <ul className="grid grid-cols-5">
        {tabs.map((item) => {
          const active = current(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`${TAB} ${active ? "font-semibold text-accent" : "font-medium text-muted"}`}
              >
                <Icon name={item.icon} size={22} />
                {item.label}
              </Link>
            </li>
          );
        })}
        <li>
          <details ref={ref} key={pathname}>
            <summary
              className={`${TAB} cursor-pointer list-none [&::-webkit-details-marker]:hidden ${moreActive ? "font-semibold text-accent" : "font-medium text-muted"}`}
            >
              <Icon name="more" size={22} />
              {moreLabel}
            </summary>
            <ul className={`fixed inset-x-0 ${ABOVE_BOTTOM_NAV} z-20 max-h-[calc(100dvh-8rem)] overflow-y-auto border-t border-line bg-surface pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pb-2`}>
              <li aria-hidden className="sticky top-0 z-10 -ml-[max(1rem,env(safe-area-inset-left))] -mr-[max(1rem,env(safe-area-inset-right))] bg-surface pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pb-1 pt-3 text-sm font-semibold text-ink">
                {sheetTitle}
              </li>
              {sheet.map((item, index) => {
                const active = current(item.href);
                // Divider only before the first account link: content links above, account links below (ux-kierunek §15, decision 27).
                const startsAccount = item.account && !sheet[index - 1]?.account;
                const startsGroup = item.group !== undefined && item.group !== sheet[index - 1]?.group;
                return (
                  <li key={item.href} className={startsAccount ? "mt-2 border-t-2 border-line-strong" : startsGroup ? "" : "border-t border-line"}>
                    {startsGroup && (
                      <p className="pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-muted">{item.group}</p>
                    )}
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-12 items-center text-md ${active ? "font-semibold text-accent" : "font-medium text-ink"}`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </details>
        </li>
      </ul>
    </nav>
  );
}

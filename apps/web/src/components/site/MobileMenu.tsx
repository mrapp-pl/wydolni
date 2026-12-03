"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Icon } from "@/components/ui/Icon";
import { NavLink } from "./NavLink";

/** Menu strony na wąskim ekranie. <details> działa bez JS; key={pathname} zamyka je po przejściu na inną stronę. */
// Teksty z serwera (SiteHeader): menu jest na każdej stronie publicznej i nie ciągnie słownika do przeglądarki.
export function MobileMenu({ label, moreLabel, items }: { label: string; moreLabel: string; items: { href: string; label: string; secondary?: boolean }[] }) {
  const pathname = usePathname();
  const ref = useRef<HTMLDetailsElement>(null);

  // Escape zamyka menu i oddaje fokus przyciskowi; kliknięcie poza menu też je zamyka.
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
    <details ref={ref} key={pathname} className="group wide:hidden">
      <summary
        className="flex size-11 cursor-pointer list-none items-center justify-center rounded-control text-ink [&::-webkit-details-marker]:hidden"
        aria-label={label}
      >
        <Icon name="menu" />
      </summary>
      <nav
        aria-label={label}
        className="absolute inset-x-0 top-full z-20 max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-line bg-surface px-4 pb-4"
      >
        <ul className="flex flex-col">
          {items.filter((item) => !item.secondary).map((item) => (
            <li key={item.href} className="border-t border-line first:border-t-0">
              <NavLink href={item.href} className="flex min-h-12 items-center text-md font-medium text-ink">
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm font-medium text-muted">{moreLabel}</p>
        <ul className="flex flex-col">
          {items.filter((item) => item.secondary).map((item) => (
            <li key={item.href} className="border-t border-line first:border-t-0">
              <NavLink href={item.href} className="flex min-h-11 items-center text-md text-muted">
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </details>
  );
}

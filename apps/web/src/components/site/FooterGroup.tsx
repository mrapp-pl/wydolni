"use client";

import { useEffect, useRef } from "react";

/**
 * Kolumna stopki: na szerokim ekranie zawsze otwarta (nagłówek jak zwykły tytuł), na telefonie zwijana.
 * Bez JS wszystko jest otwarte (zwykłe linki), więc nic nie znika z HTML-a.
 */
export function FooterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const wide = window.matchMedia("(min-width: 900px)");
    const sync = () => {
      el.open = wide.matches;
    };
    sync();
    wide.addEventListener("change", sync);
    return () => wide.removeEventListener("change", sync);
  }, []);

  return (
    <details ref={ref} open className="group border-t border-line wide:border-t-0">
      <summary
        className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-semibold text-ink wide:pointer-events-none wide:cursor-default [&::-webkit-details-marker]:hidden"
        onClick={(event) => {
          if (window.matchMedia("(min-width: 900px)").matches) event.preventDefault();
        }}
      >
        {title}
        <span aria-hidden="true" className="text-muted transition-transform group-open:rotate-180 wide:hidden">
          ▾
        </span>
      </summary>
      {children}
    </details>
  );
}

"use client";

import { useEffect, type ReactNode } from "react";

/**
 * Collapsed `<details>` do not print. Inside this wrapper every closed one is opened for the print dialog and restored afterwards
 * (decision 24: collapsed groups stay printable). Also opens the group that holds the element named by the URL hash.
 */
export function PrintOpen({ children }: { children: ReactNode }) {
  useEffect(() => {
    let closed: HTMLDetailsElement[] = [];
    const root = () => document.querySelectorAll<HTMLDetailsElement>("[data-print-open] details");
    const before = () => {
      closed = [...root()].filter((d) => !d.open);
      for (const d of closed) d.open = true;
    };
    const after = () => {
      for (const d of closed) d.open = false;
      closed = [];
    };
    const openHash = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      const target = id ? document.getElementById(id) : null;
      if (!target) return;
      let opened = false;
      for (let d = target.closest("details"); d; d = d.parentElement?.closest("details") ?? null) {
        if (!d.open) {
          d.open = true;
          opened = true;
        }
      }
      if (opened) target.scrollIntoView({ block: "start" });
    };
    openHash();
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    window.addEventListener("hashchange", openHash);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
      window.removeEventListener("hashchange", openHash);
      after();
    };
  }, []);
  return <div data-print-open>{children}</div>;
}

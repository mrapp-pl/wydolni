"use client";

import { useEffect } from "react";

/**
 * Opens the `<details>` that belongs to the element named by the URL hash (on load, on `hashchange` and on clicks on in-page `#` links), so an
 * in-page link to a collapsed group lands on visible content. A hash that names a form field also puts the cursor in it. Renders nothing; without JS the section heading is the target.
 */
export function OpenOnHash() {
  useEffect(() => {
    const open = (hash: string = window.location.hash) => {
      const id = decodeURIComponent(hash.slice(1));
      if (!id) return;
      const target = document.getElementById(id);
      if (!target) return;
      const details = target.matches("details") ? target : target.querySelector("details");
      if (details instanceof HTMLDetailsElement) details.open = true;
      for (let d = target.closest("details"); d; d = d.parentElement?.closest("details") ?? null) d.open = true;
      const field = target.matches("input, select, textarea");
      target.scrollIntoView({ block: field ? "center" : "start" });
      if (field) target.focus({ preventScroll: true });
    };
    const onHashChange = () => open();
    // Next's client-side navigation to `#id` uses pushState, which fires no `hashchange`.
    const onClick = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest("a") : null;
      const href = a?.getAttribute("href");
      if (href?.startsWith("#")) open(href);
    };
    open();
    window.addEventListener("hashchange", onHashChange);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("hashchange", onHashChange);
      document.removeEventListener("click", onClick);
    };
  }, []);
  return null;
}

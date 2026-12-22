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
      if (!id) return true;
      const target = document.getElementById(id);
      if (!target) return false;
      const details = target.matches("details") ? target : target.querySelector("details");
      if (details instanceof HTMLDetailsElement) details.open = true;
      for (let d = target.closest("details"); d; d = d.parentElement?.closest("details") ?? null) d.open = true;
      const field = target.matches("input, select, textarea");
      target.scrollIntoView({ block: field ? "center" : "start" });
      if (field) target.focus({ preventScroll: true });
      return true;
    };
    // Content that loads or sits behind a consent gate appears later than this component: wait for the target, but not forever.
    const late = new MutationObserver(() => {
      if (open()) late.disconnect();
    });
    const giveUp = window.setTimeout(() => late.disconnect(), 15_000);
    const onHashChange = () => void open();
    // Next's client-side navigation to `#id` uses pushState, which fires no `hashchange`.
    const onClick = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest("a") : null;
      const href = a?.getAttribute("href");
      if (href?.startsWith("#")) open(href);
    };
    if (!open()) late.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("hashchange", onHashChange);
    document.addEventListener("click", onClick);
    return () => {
      late.disconnect();
      window.clearTimeout(giveUp);
      window.removeEventListener("hashchange", onHashChange);
      document.removeEventListener("click", onClick);
    };
  }, []);
  return null;
}

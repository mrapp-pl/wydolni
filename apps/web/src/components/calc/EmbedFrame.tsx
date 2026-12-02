"use client";

import { useEffect } from "react";
import { heightMessage, type EmbedTheme } from "@/lib/embed-params";

/** Ustawia motyw z parametru (bez zapisu) i wysyła do strony gospodarza wyłącznie wysokość treści. */
export function EmbedFrame({ theme, children }: { theme: EmbedTheme; children: React.ReactNode }) {
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "auto") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    if (window.parent === window) return;
    const post = () => {
      const msg = heightMessage(document.documentElement.scrollHeight);
      if (msg) window.parent.postMessage(msg, "*");
    };
    post();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(post);
    observer.observe(document.body);
    return () => observer.disconnect();
  }, []);

  return <>{children}</>;
}

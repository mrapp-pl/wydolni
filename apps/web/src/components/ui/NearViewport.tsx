"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Calls `onNear` once, when its content is about one screen away from view: for data that is large and needed only by
 * people who scroll this far. Without browser support it calls at once, as on screens that match `atOnceOn` (a media query).
 */
export function NearViewport({ onNear, atOnceOn, children }: { onNear: () => void; atOnceOn?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const call = useRef(onNear);
  useEffect(() => {
    call.current = onNear;
  });
  useEffect(() => {
    if (!box.current || typeof IntersectionObserver === "undefined" || (atOnceOn && window.matchMedia(atOnceOn).matches)) {
      call.current();
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        call.current();
      },
      { rootMargin: "100% 0px" },
    );
    io.observe(box.current);
    return () => io.disconnect();
  }, [atOnceOn]);
  return <div ref={box}>{children}</div>;
}

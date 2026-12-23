"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Calls `onNear` once, when its content is about one screen away from view: for data that is large and needed only by
 * people who scroll this far. Without browser support it calls at once.
 */
export function NearViewport({ onNear, children }: { onNear: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const call = useRef(onNear);
  useEffect(() => {
    call.current = onNear;
  });
  useEffect(() => {
    if (!box.current || typeof IntersectionObserver === "undefined") {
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
  }, []);
  return <div ref={box}>{children}</div>;
}

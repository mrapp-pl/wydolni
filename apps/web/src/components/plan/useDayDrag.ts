"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";

// Dragging a session between the day cells of the week, with a mouse, a pen or a finger (pointer events, no library).
// A mouse drag starts after a few pixels, so a click still picks the day. A finger must rest first: until then the page
// scrolls as usual, and once the session is lifted the page stays still. Escape or leaving the days drops nothing.
// Cells carry `data-drag-day="YYYY-MM-DD"`. Not the only way: the day card has the same move as a list of days.

const MOUSE_START_PX = 6;
const TOUCH_HOLD_MS = 350;
const TOUCH_SLOP_PX = 10;

export interface DayDrag {
  from: string;
  /** Day under the pointer, null outside the days. */
  over: string | null;
  x: number;
  y: number;
}

const dayAt = (x: number, y: number): string | null => document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-drag-day]")?.dataset.dragDay ?? null;

export function useDayDrag({ canDrag, onDrop }: { canDrag: (day: string) => boolean; onDrop: (from: string, to: string) => void }) {
  const [drag, setDrag] = useState<DayDrag | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const drop = useRef(onDrop);
  useEffect(() => {
    drop.current = onDrop;
  });
  useEffect(() => () => stop.current?.(), []);

  function onPointerDown(e: ReactPointerEvent<HTMLElement>) {
    const from = (e.target as Element).closest<HTMLElement>("[data-drag-day]")?.dataset.dragDay;
    stop.current?.();
    if (!from || !e.isPrimary || e.button !== 0 || !canDrag(from)) return;
    const touch = e.pointerType === "touch";
    const { pointerId, clientX: startX, clientY: startY } = e;
    let lifted = false;
    const lift = (x: number, y: number) => {
      lifted = true;
      setDrag({ from, over: dayAt(x, y), x, y });
    };
    const hold = touch ? window.setTimeout(() => lift(startX, startY), TOUCH_HOLD_MS) : undefined;

    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const far = Math.hypot(ev.clientX - startX, ev.clientY - startY);
      if (lifted) setDrag({ from, over: dayAt(ev.clientX, ev.clientY), x: ev.clientX, y: ev.clientY });
      else if (touch) {
        if (far > TOUCH_SLOP_PX) end(); // the finger scrolls the page
      } else if (far > MOUSE_START_PX) lift(ev.clientX, ev.clientY);
    };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const to = lifted ? dayAt(ev.clientX, ev.clientY) : null;
      end();
      if (to && to !== from) drop.current(from, to);
    };
    const cancel = (ev: PointerEvent) => {
      if (ev.pointerId === pointerId) end();
    };
    const key = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") end();
    };
    // Only a non-passive `touchmove` can keep the page still; before the lift it is left alone.
    const still = (ev: TouchEvent) => {
      if (lifted) ev.preventDefault();
    };
    // Android opens a menu on a long press, which would end the drag.
    const noMenu = (ev: Event) => {
      if (touch) ev.preventDefault();
    };
    function end() {
      window.clearTimeout(hold);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", key);
      window.removeEventListener("touchmove", still);
      window.removeEventListener("contextmenu", noMenu);
      stop.current = null;
      setDrag(null);
    }
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", key);
    window.addEventListener("touchmove", still, { passive: false });
    window.addEventListener("contextmenu", noMenu);
    stop.current = end;
  }

  return { drag, onPointerDown };
}

"use client";

import { useRef, type TouchEvent } from "react";
import { swipeStep } from "@wydolni/core/calendar-nav";

/** Controls that use horizontal drags themselves (text selection, sliders, date pickers): never start a swipe on them. */
const OWN_DRAG = "input, textarea, select, [role='slider'], [data-no-swipe]";

/** True when a touch that starts on `el` should be left alone: a control with its own drag or a row that scrolls sideways. */
export function blocksSwipe(el: Element | null, root: Element | null): boolean {
  for (let node = el; node && node !== root; node = node.parentElement) {
    if (node.matches(OWN_DRAG)) return true;
    if (node.scrollWidth > node.clientWidth + 1 && /(auto|scroll)/.test(getComputedStyle(node).overflowX)) return true;
  }
  return false;
}

/**
 * Horizontal swipe on touch screens steps a period or a day (left = next, right = previous), like the phone app.
 * Spread the result on the container; vertical scrolling, taps and sideways-scrolling rows are not affected.
 */
export function useSwipeStep(onStep: (dir: -1 | 1) => void) {
  const start = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart(e: TouchEvent<HTMLElement>) {
      const t = e.touches[0];
      const single = e.touches.length === 1 && t && !blocksSwipe(e.target as Element, e.currentTarget);
      start.current = single ? { x: t.clientX, y: t.clientY } : null;
    },
    onTouchEnd(e: TouchEvent<HTMLElement>) {
      const from = start.current;
      start.current = null;
      const t = e.changedTouches[0];
      if (!from || !t) return;
      const dir = swipeStep(t.clientX - from.x, t.clientY - from.y);
      if (dir !== 0) onStep(dir);
    },
    onTouchCancel() {
      start.current = null;
    },
  };
}

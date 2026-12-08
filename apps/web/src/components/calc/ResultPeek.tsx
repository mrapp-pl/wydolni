"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { BigNumber } from "@/components/ui/BigNumber";
import { ABOVE_BOTTOM_NAV } from "@/components/ui/layout";

/** Set on `<body>` while the bar is visible; `StickyAction` reads it (UX decision 35). */
export const PEEK_ATTR = "data-peek-bar";

type Peek = { label: string; value: string };

// The headline number of `ResultHero` is the first BigNumber at hero (40 px) or card (32 px) size inside the tool.
// Read from the DOM on purpose: no extra markup in the result components, so embeds keep their bundle size.
const HERO = '[class*="text-[40px]"], [class*="text-[32px]"]';

function readHero(num: HTMLElement): Peek {
  const row = num.parentElement; // BigNumber: <span> value + unit </span>
  const block = row?.parentElement?.parentElement; // <p> → hero block with the label above
  const label = block?.firstElementChild?.textContent ?? "";
  const value = [...(row?.children ?? [])].map((c) => c.textContent ?? "").join(" ");
  return { label, value };
}

const TEXT_INPUT = "input:not([type=radio]):not([type=checkbox]):not([type=button]):not([type=submit]), textarea, select";

/**
 * Phone only: when the headline result sits below the screen and the user is at the inputs, a slim bar above the
 * bottom navigation keeps the number in sight and scrolls to the full result on tap. The bar hides while a text
 * field has focus (the keyboard is open; decision: hidden, not lifted above the keyboard, because the keyboard
 * leaves no room for the bar and the result is one tap away after blur) and when the result is on screen or above it, so it never covers content.
 * The result block itself is unchanged; the bar is a duplicate and stays out of the accessibility tree except for its button.
 */
function ResultPeekBar({ root }: { root: RefObject<HTMLDivElement | null> }) {
  const [peek, setPeek] = useState<Peek | null>(null);
  const [below, setBelow] = useState(false);
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    const box = root.current;
    if (!box || typeof IntersectionObserver === "undefined") return;
    let observed: Element | null = null;
    const io = new IntersectionObserver(([entry]) => {
      if (entry) setBelow(!entry.isIntersecting && entry.boundingClientRect.top > 0);
    });
    const sync = () => {
      const hero = box.querySelector<HTMLElement>(HERO);
      if (hero !== observed) {
        if (observed) io.unobserve(observed);
        observed = hero;
        if (hero) io.observe(hero);
        else setBelow(false);
      }
      const next = hero ? readHero(hero) : null;
      setPeek((prev) => (prev?.value === next?.value && prev?.label === next?.label ? prev : next));
    };
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(box, { childList: true, subtree: true, characterData: true });
    const onFocus = (e: FocusEvent) => setTyping(e.target instanceof Element && e.target.matches(TEXT_INPUT));
    const onBlur = () => setTyping(false);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", onBlur);
    return () => {
      io.disconnect();
      mo.disconnect();
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", onBlur);
    };
  }, [root]);

  const show = () => {
    const hero = root.current?.querySelector(HERO);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    hero?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
  };

  const visible = Boolean(peek && below && !typing);
  // Decision 35: one pinned bar at a time. While this bar is up, `StickyAction` falls back to its in-flow position.
  useEffect(() => {
    if (!visible) return;
    document.body.setAttribute(PEEK_ATTR, "");
    return () => document.body.removeAttribute(PEEK_ATTR);
  }, [visible]);

  return visible && peek ? (
        <div className={`fixed inset-x-0 ${ABOVE_BOTTOM_NAV} z-10 flex items-center justify-between gap-3 border-t border-line bg-surface pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] py-2 wide:hidden print:hidden`}>
          <p aria-hidden="true" className="flex min-w-0 flex-col gap-0.5">
            <span className="truncate text-xs text-muted">{peek.label}</span>
            <BigNumber value={peek.value} size="tile" />
          </p>
          <button
            type="button"
            onClick={show}
            className="min-h-11 shrink-0 rounded-pill bg-accent px-5 text-md font-semibold text-on-accent"
          >
            {t("calc.common.peekShow")}
          </button>
        </div>
  ) : null;
}

/** Wraps a whole calculator (inputs and result); used by `CalcWidget` only, so embeds keep their bundle size. */
export function ResultPeek({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  return (
    <>
      <div ref={root} className="min-w-0">
        {children}
      </div>
      <ResultPeekBar root={root} />
    </>
  );
}

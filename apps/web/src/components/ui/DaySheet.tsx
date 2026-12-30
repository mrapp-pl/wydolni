"use client";

import {
  useEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { dayKeyStep } from "@wydolni/core/calendar-nav";
import { useSwipeStep } from "@/lib/use-swipe-step";
import { StepButton } from "./StepButton";

/** Fields where the arrow keys move the caret or change a value: the sheet never steps a day from them. */
const TYPING =
  "input, textarea, select, [contenteditable]:not([contenteditable=false]), [role=slider], [role=radio], [role=tab], [data-no-swipe]";

/**
 * Day detail container: a bottom sheet on a phone, a side panel from `wide` (app direction §5.2, §6).
 * Built on the native `<dialog>` (modal): focus is trapped, Escape and the backdrop close it. Focus moves to the close button on open and returns to
 * the opener on close (explicit, tested). Controlled by `open` + `onClose`. The content is a slot; the title names the day ("sobota, 5 grudnia").
 */
export function DaySheet({
  open,
  onClose,
  title,
  closeLabel,
  onStep,
  stepLabels,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  /** Optional: steps to the previous (-1) / next (+1) day. Adds buttons, arrow keys and a horizontal swipe. */
  onStep?: (dir: -1 | 1) => void;
  stepLabels?: { prev: string; next: string };
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const swipe = useSwipeStep((dir) => onStep?.(dir));
  const onKeyDown = (e: KeyboardEvent<HTMLDialogElement>) => {
    if (!onStep || e.defaultPrevented) return;
    const dir = dayKeyStep(e.key, {
      alt: e.altKey,
      ctrl: e.ctrlKey,
      meta: e.metaKey,
      shift: e.shiftKey,
    });
    if (dir === 0 || (e.target instanceof Element && e.target.closest(TYPING)))
      return;
    e.preventDefault();
    onStep(dir);
  };

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      const active = document.activeElement;
      opener.current =
        active instanceof HTMLElement && active !== document.body
          ? active
          : null;
      dialog.showModal();
      // Explicit, so entry does not depend on the browser's autofocus choice: the close button is first in tab order.
      closeRef.current?.focus();
    }
    if (!open && dialog.open) {
      dialog.close();
      const back = opener.current;
      opener.current = null;
      if (back?.isConnected) back.focus();
    }
  }, [open]);

  // Stepping replaces the day's content. If the focused control went with it, focus would fall out of the dialog and
  // the arrow keys would stop working: keep it on the day's title instead.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog?.open) return;
    const active = document.activeElement;
    if (!active || active === document.body) headingRef.current?.focus();
  }, [title]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      onKeyDown={onKeyDown}
      // A stepping sheet keeps one height on a phone, so the buttons do not jump from one day to the next.
      // Sideways swipes belong to the sheet there: without this the browser may read one as "back" and leave the page.
      className={`${onStep ? "h-[85dvh] overscroll-contain " : ""}m-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-sheet border border-line bg-surface p-0 text-ink backdrop:bg-black/50 wide:ml-auto wide:mt-0 wide:h-dvh wide:max-h-none wide:w-[26rem] wide:rounded-none wide:border-y-0 wide:border-r-0`}
    >
      <div className={`flex min-h-full flex-col gap-4 p-5${onStep ? " touch-pan-y touch-pinch-zoom" : ""}`} {...(onStep ? swipe : {})}>
        {(() => {
          const heading = (
            <h2
              ref={headingRef}
              id={titleId}
              tabIndex={-1}
              aria-live={onStep ? "polite" : undefined}
              className="text-xl font-bold leading-tight text-ink outline-none"
            >
              {title}
            </h2>
          );
          const close = (
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="btn-press inline-flex size-11 shrink-0 items-center justify-center rounded-pill bg-lane text-ink hover:bg-line"
            >
              <span aria-hidden="true">×</span>
            </button>
          );
          // With stepping the controls get their own row: the date keeps one line and never moves the buttons.
          return onStep && stepLabels ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex gap-1.5">
                  <StepButton direction="prev" onClick={() => onStep(-1)} aria-label={stepLabels.prev} />
                  <StepButton direction="next" onClick={() => onStep(1)} aria-label={stepLabels.next} />
                </div>
                {close}
              </div>
              {heading}
            </div>
          ) : (
            <div className="flex items-start justify-between gap-3">
              {heading}
              {close}
            </div>
          );
        })()}
        {children}
      </div>
    </dialog>
  );
}

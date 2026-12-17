"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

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
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      const active = document.activeElement;
      opener.current = active instanceof HTMLElement && active !== document.body ? active : null;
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
      className="m-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-sheet border border-line bg-surface p-0 text-ink backdrop:bg-black/50 wide:ml-auto wide:mt-0 wide:h-dvh wide:max-h-none wide:w-[26rem] wide:rounded-none wide:border-y-0 wide:border-r-0"
    >
      <div className="flex flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-xl font-bold leading-tight text-ink">
            {title}
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label={closeLabel}
            className="btn-press inline-flex size-11 shrink-0 items-center justify-center rounded-pill bg-lane text-ink hover:bg-line"
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

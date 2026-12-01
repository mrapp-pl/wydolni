"use client";

import { useEffect, useId, useRef } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "./Button";

/**
 * Potwierdzenie akcji w natywnym `<dialog>` (zamiast window.confirm): fokus startuje na „Anuluj”,
 * Esc i kliknięcie w tło zamykają. Sterowany z zewnątrz — `open` + `onCancel`/`onConfirm`.
 */
export function ConfirmDialog({
  open,
  message,
  confirmLabel = t("common.remove"),
  danger = true,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const messageId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onCancel();
      }}
      aria-labelledby={messageId}
      aria-describedby={messageId}
      className="m-auto w-[min(92vw,26rem)] rounded-card border border-line bg-surface p-0 text-ink backdrop:bg-black/50"
    >
      {/* Margines jest wewnątrz div-a, więc dotknięcie go nie zamyka okna; tylko tło (sam <dialog>) anuluje. */}
      <div className="p-5">
        <p id={messageId} className="text-base">
          {message}
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="secondary" autoFocus onClick={onCancel}>
            {t("common.cancel")}
          </Button>
          <Button variant={danger ? "danger" : "primary"} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

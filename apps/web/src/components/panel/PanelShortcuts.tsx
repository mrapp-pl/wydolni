"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { CARD_SURFACE } from "@/components/ui/Card";
import { OPEN_JUMP_EVENT, PANEL_SHORTCUTS, panelKeyAction, setShortcutsOff, shortcutTarget, shortcutsOff } from "./shortcuts";

/** On the target screen itself only the hash changes, and the router reports no `hashchange` for that — the screens listen to it. */
function sameScreenHash(href: string): boolean {
  const url = new URL(href, window.location.origin);
  if (!url.hash || url.pathname !== window.location.pathname) return false;
  if (window.location.hash === url.hash) window.dispatchEvent(new HashChangeEvent("hashchange"));
  else window.location.hash = url.hash;
  return true;
}

/** Keyboard shortcuts in the panel (#2175): n / t / w go to the add-meal, add-workout and weight forms; "?" lists them. */
export function PanelShortcuts() {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const [open, setOpen] = useState(false);
  const [off, setOff] = useState(false);
  const offRef = useRef(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (dialogRef.current?.open || document.querySelector("dialog[open]")) return;
      const action = panelKeyAction(e);
      // "?" still answers when the shortcuts are off: it is the way back to the switch.
      if (!action || (offRef.current && action.kind !== "help")) return;
      e.preventDefault();
      if (action.kind === "go") {
        if (!sameScreenHash(action.href)) router.push(shortcutTarget(action.href, window.location));
      } else if (action.kind === "jump") {
        window.dispatchEvent(new Event(OPEN_JUMP_EVENT));
      } else {
        setOff(offRef.current);
        openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        setOpen(true);
      }
    };
    offRef.current = shortcutsOff();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) {
      dialog.close();
      openerRef.current?.focus();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="shortcuts-title"
      onClose={() => setOpen(false)}
      className={`mx-auto mt-[10dvh] w-[min(92vw,28rem)] ${CARD_SURFACE} p-5 text-ink backdrop:bg-black/50`}
    >
      <h2 id="shortcuts-title" className="text-lg font-semibold">{t("panel.shortcuts.title")}</h2>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-md">
        {[...PANEL_SHORTCUTS.map((s) => ({ key: s.key, label: t(`panel.shortcuts.${s.id}`) })), { key: "/", label: t("panel.shortcuts.jump") }, { key: "?", label: t("panel.shortcuts.help") }].map((row) => (
          <div key={row.key} className="contents">
            <dt>
              <kbd className="rounded border border-line px-1.5 font-mono text-sm">{row.key}</kbd>
            </dt>
            <dd>{row.label}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-muted">{t("panel.shortcuts.note")}</p>
      <label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3 text-md">
        <input
          type="checkbox"
          className="size-5 accent-[var(--accent)]"
          checked={!off}
          onChange={(e) => {
            const next = !e.target.checked;
            offRef.current = next;
            setOff(next);
            setShortcutsOff(next);
          }}
        />
        {t("panel.shortcuts.enabled")}
      </label>
      <div className="mt-2">
        <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>
          {t("panel.shortcuts.close")}
        </Button>
      </div>
    </dialog>
  );
}

"use client";

import { useEffect, useId, useRef, useState } from "react";
import { OPEN_JUMP_EVENT } from "./shortcuts";
import { useRouter } from "next/navigation";
import { matchJumpTargets, parseJumpDate, type JumpTarget } from "@wydolni/core/panel-jump";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { CARD_SURFACE } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { formatDayLong } from "@/lib/format-day";
import { navDescription, panelNav, type NavItem } from "@/lib/navigation";
import { useAiStatus } from "@/lib/ai-status";
import { useCoachesAnyone, useProgramFromCoach } from "@/lib/coaching";
import { useModules } from "@/lib/modules";
import { useUserType } from "@/lib/user-type";
import { useToday } from "@/components/nutrition/ui";

const CALENDAR_HREF = "/app/zywienie/kalendarz";

/** Words people type that are not in the name or description of the screen. */
const JUMP_KEYWORDS: Partial<Record<string, MessageKey>> = {
  "/app/zywienie": "nav.jump.keywords.nutrition",
  "/app/dziennik": "nav.jump.keywords.journal",
  "/app/starty": "nav.jump.keywords.races",
  "/app/trendy": "nav.jump.keywords.trends",
  "/app/ustawienia": "nav.jump.keywords.settings",
};

type Target = JumpTarget & { icon: NavItem["icon"] };

/**
 * Quick jump (Ctrl/Cmd+K): a native modal dialog (focus trap and return to the opener, Esc closes) with a listbox of
 * the destinations the current mode shows, plus a typed day ("wczoraj", "2026-12-05") that opens that calendar day.
 */
export function PanelJump({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const nav = panelNav(useUserType(), { assistant: useAiStatus().status.visible, modules: useModules(), athletes: useCoachesAnyone(), strength: useProgramFromCoach() });
  const today = useToday();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const listId = useId();
  const labelId = useId();

  const seen = new Set<string>();
  const destinations: Target[] = [...nav.groups.flatMap((g) => g.items), ...nav.tabs, ...nav.more]
    .filter((i) => (seen.has(i.href) ? false : (seen.add(i.href), true)))
    .map((i) => ({ href: i.href, icon: i.icon, title: t(i.label), description: navDescription[i.href] ? t(navDescription[i.href]!) : "", keywords: JUMP_KEYWORDS[i.href] ? t(JUMP_KEYWORDS[i.href]!) : undefined }));
  // The year page has no menu item (the journal links to it), so typing "rok" found nothing.
  if (seen.has("/app/dziennik")) destinations.push({ href: "/app/rok", icon: "trends", title: t("journal.year.title"), description: t("nav.jump.yearDescription") });

  const day = today ? parseJumpDate(query, today) : null;
  const matched = matchJumpTargets(destinations, query);
  const results: Target[] = day
    ? [{ href: `${CALENDAR_HREF}?dzien=${day}`, icon: "plan", title: t("nav.jump.day", { date: formatDayLong(day) }), description: t("nav.jump.dayDescription") }, ...matched]
    : matched;

  const show = () => {
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setQuery("");
    setIndex(0);
    setOpen(true);
  };
  const close = () => setOpen(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // The layout mounts one trigger for the sidebar and one for the phone header; only the visible one answers.
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && buttonRef.current?.offsetParent) {
        e.preventDefault();
        show();
      }
    };
    // "/" from the panel shortcuts (#2175) opens the same dialog; only the visible trigger answers.
    const onOpen = () => {
      if (buttonRef.current?.offsetParent) show();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_JUMP_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_JUMP_EVENT, onOpen);
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) {
      dialog.close();
      openerRef.current?.focus();
    }
  }, [open]);

  const go = (target: Target | undefined) => {
    if (!target) return;
    close();
    router.push(target.href);
  };

  const active = Math.min(index, Math.max(0, results.length - 1));

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={show}
        aria-haspopup="dialog"
        aria-label={compact ? t("nav.jump.open") : undefined}
        className={
          compact
            ? "inline-flex min-h-11 min-w-11 items-center justify-center rounded-control text-muted hover:text-ink"
            : "flex min-h-9 w-full items-center gap-2.5 rounded-control border border-line px-2.5 text-sm font-medium text-muted hover:bg-lane hover:text-ink pointer-coarse:min-h-11"
        }
      >
        <Icon name="search" size={compact ? 20 : 18} />
        {compact ? null : (
          <>
            <span className="flex-1 text-left">{t("nav.jump.short")}</span>
            <kbd className="rounded-control border border-line px-1.5 text-sm">Ctrl K</kbd>
          </>
        )}
      </button>
      <dialog
        ref={dialogRef}
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) close();
        }}
        aria-labelledby={labelId}
        className={`mx-auto mt-[10dvh] w-[min(92vw,32rem)] ${CARD_SURFACE} p-0 text-ink backdrop:bg-black/50`}
      >
        <div className="flex flex-col gap-3 p-4">
          <label id={labelId} htmlFor={`${listId}-input`} className="text-sm font-semibold">
            {t("nav.jump.label")}
          </label>
          <input
            id={`${listId}-input`}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={results.length > 0 ? `${listId}-${active}` : undefined}
            autoComplete="off"
            value={query}
            placeholder={t("nav.jump.placeholder")}
            onChange={(e) => {
              setQuery(e.target.value);
              setIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setIndex((active + 1) % Math.max(1, results.length));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setIndex((active - 1 + results.length) % Math.max(1, results.length));
              } else if (e.key === "Enter") {
                e.preventDefault();
                go(results[active]);
              }
            }}
            className="min-h-11 rounded-control border border-line bg-surface px-3 text-md text-ink"
          />
          <ul id={listId} role="listbox" aria-label={t("nav.jump.results")} className="flex max-h-[50dvh] flex-col gap-0.5 overflow-y-auto">
            {results.map((r, i) => (
              <li
                key={r.href}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseMove={() => setIndex(i)}
                onClick={() => go(r)}
                className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-control px-2.5 ${i === active ? "bg-accent-soft text-accent" : "text-ink"}`}
              >
                <Icon name={r.icon} size={18} />
                <span className="flex flex-1 flex-col">
                  <span className="text-sm font-semibold">{r.title}</span>
                  {r.description ? <span className="text-sm text-muted">{r.description}</span> : null}
                </span>
              </li>
            ))}
          </ul>
          {results.length === 0 ? <p className="px-1 text-sm text-muted">{t("nav.jump.none")}</p> : null}
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted">{t("nav.jump.hint")}</p>
            <button type="button" onClick={close} className="min-h-11 rounded-control px-3 text-sm font-medium text-muted hover:text-ink">
              {t("nav.jump.close")}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}

"use client";

import Link from "next/link";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { CARD_SURFACE } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { useAccount } from "@/lib/account";

type Status = "available" | "soon" | "off";

type Row = { id: "files" | "garmin" | "health" | "strava" | "races" | "backup" | "nutrition"; status: Status; href?: string };

/**
 * Order = what the user can do today first, then what is not available.
 * Fail-closed (UX direction §5.7): a row without a working path is never shown as active and has no action.
 */
export const CONNECTION_ROWS: Row[] = [
  { id: "files", status: "available", href: "/app/dziennik" },
  { id: "garmin", status: "available", href: "/app/dziennik" },
  { id: "races", status: "available", href: "/starty" },
  { id: "backup", status: "available", href: "/app/ustawienia" },
  { id: "nutrition", status: "available", href: "/app/zywienie" },
  { id: "health", status: "soon" },
  { id: "strava", status: "off" },
];

const STATUS: Record<Status, { label: MessageKey; tone: BadgeTone }> = {
  available: { label: "settings.connections.statusAvailable", tone: "ok" },
  soon: { label: "settings.connections.statusSoon", tone: "muted" },
  off: { label: "settings.connections.statusOff", tone: "muted" },
};

/** One list of rows: name, status badge (text, not colour alone), one sentence, one action. */
export function ConnectionsList() {
  const onAccount = useAccount().status === "signedIn";
  return (
    <ul className={`${CARD_SURFACE} divide-y divide-line overflow-hidden`}>
      {CONNECTION_ROWS.map((row) => {
        const title = t(`settings.connections.rows.${row.id}.title` as MessageKey);
        const text = row.id === "backup" && onAccount ? t("settings.connections.rows.backup.textAccount") : t(`settings.connections.rows.${row.id}.text` as MessageKey);
        const status = STATUS[row.status];
        const body = (
          <>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-md font-semibold text-ink">{title}</span>
                <Badge tone={status.tone} size="xs">
                  {t(status.label)}
                </Badge>
              </span>
              <span className="text-sm text-muted">{text}</span>
              {row.status === "available" ? <span className="text-xs text-muted">{t("settings.connections.sync")}</span> : null}
            </span>
            {row.href ? <Icon name="chevronRight" size={18} className="shrink-0 text-muted" /> : null}
          </>
        );
        return (
          <li key={row.id}>
            {row.href ? (
              <Link
                href={row.href}
                className="flex min-h-11 items-center justify-between gap-3 px-4 py-3 hover:bg-lane pointer-coarse:active:bg-lane"
              >
                {body}
              </Link>
            ) : (
              <div className="flex min-h-11 items-center justify-between gap-3 px-4 py-3">{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

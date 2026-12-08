"use client";

import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import type { GatedPurpose } from "@/components/legal/ConsentGate";
import { Icon } from "@/components/ui/Icon";
import { DomainIcon, Ring } from "./charts";
import type { TileModel } from "./model";
import { CARD_SURFACE } from "@/components/ui/Card";
import { Caption } from "@/components/ui/Caption";

/** Kafel celu: ikona obszaru + nazwa, duża liczba, jedna linia kontekstu i pierścień postępu (gdy jest cel). */
function Tile({ tile }: { tile: TileModel }) {
  const pct = tile.fraction === null ? null : Math.round(Math.min(1, Math.max(0, tile.fraction)) * 100);
  return (
    <li className="flex min-w-0 flex-col gap-1">
      <Link
        href={tile.href}
        className={`${CARD_SURFACE} flex min-w-0 flex-1 flex-col gap-2 p-3 transition-colors hover:border-muted sm:p-4`}
      >
        <span className="flex min-w-0 items-center gap-2">
          <DomainIcon domain={tile.domain} icon={tile.icon} />
          <Caption className="truncate">{tile.label}</Caption>
        </span>
        <span className="flex min-w-0 items-end justify-between gap-2">
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-xl leading-7 font-semibold text-ink">
              {tile.value}
              {tile.unit ? <span className="ml-1 text-sm font-medium text-muted">{tile.unit}</span> : null}
            </span>
            <span className="flex min-w-0 items-center gap-1 text-xs text-muted">
              {tile.status ? (
                <Icon name={tile.status === "ok" ? "check" : "alert"} size={14} className={tile.status === "ok" ? "shrink-0 text-ok" : "shrink-0 text-warn"} />
              ) : null}
              <span>{tile.sub}</span>
            </span>
          </span>
          {pct !== null ? (
            <Ring domain={tile.domain} fraction={tile.fraction ?? 0} label={t("dashboard.goals.progress", { label: tile.label, pct })}>
              {pct}%
            </Ring>
          ) : null}
        </span>
      </Link>
      {tile.explain ? (
        <details className="px-1 text-xs text-muted">
          <summary className="flex min-h-8 pointer-coarse:min-h-11 cursor-pointer items-center font-medium text-ink">{tile.explain.action}</summary>
          <div className="flex flex-col gap-1 pb-2">
            <p className="font-medium text-ink">{tile.explain.title}</p>
            {tile.explain.lines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        </details>
      ) : null}
    </li>
  );
}

const GATE_SCREEN: Record<GatedPurpose, string> = { health_data: "/app/cele", nutrition_data: "/app/zywienie" };

/** Jednolinijkowe zaproszenie zamiast kafli, na które nie ma zgody (zgodę wyraża się na ekranie modułu). */
function ConsentHint({ purpose }: { purpose: GatedPurpose }) {
  return (
    <Link
      href={GATE_SCREEN[purpose]}
      className="flex min-h-10 pointer-coarse:min-h-11 items-center gap-2 rounded-card border border-dashed border-line px-3 py-2 text-sm text-muted hover:border-muted hover:text-ink"
    >
      <Icon name="plus" size={16} className="shrink-0" />
      <span className="min-w-0 flex-1">{t(`legal.gate.invite.${purpose}.title`)}</span>
      <span className="shrink-0 font-semibold text-ink">{t(`legal.gate.invite.${purpose}.action`)}</span>
    </Link>
  );
}

export function GoalTiles({ tiles, missing }: { tiles: TileModel[]; missing: GatedPurpose[] }) {
  return (
    <section aria-label={t("dashboard.goals.title")} className="flex flex-col gap-3">
      {tiles.length > 0 ? (
        <ul className={["grid grid-cols-2 gap-3", tiles.length === 4 ? "wide:grid-cols-4" : tiles.length === 5 ? "sm:grid-cols-3 xl:grid-cols-5" : tiles.length > 2 ? "sm:grid-cols-3" : ""].join(" ")}>
          {tiles.map((tile) => (
            <Tile key={tile.key} tile={tile} />
          ))}
        </ul>
      ) : null}
      {missing.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {missing.map((purpose) => (
            <ConsentHint key={purpose} purpose={purpose} />
          ))}
        </div>
      ) : null}
    </section>
  );
}

"use client";

import { useState } from "react";
import { dismissMigration, heldCount, migrateDeviceToAccount, type PendingMigration } from "@wydolni/data/migrate";
import { activeBackend } from "@wydolni/data/remote";
import { t, tp } from "@wydolni/ui-tokens/i18n";

import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { getStore } from "@/lib/data";
import { Notice } from "@/components/ui/Notice";
import { SectionTitle } from "@/components/ui/SectionTitle";

type Phase = { kind: "idle" } | { kind: "running"; done: number; total: number } | { kind: "error" };

/**
 * Pierwsze logowanie na urządzeniu z danymi trybu lokalnego: przenieść je na konto czy zostawić w urządzeniu.
 * Po przeniesieniu strona przeładowuje się, żeby ekrany wczytały dane już z konta.
 */
export function MigrationCard({
  pending,
  onDismissed,
  embedded,
}: {
  pending: PendingMigration;
  onDismissed?: () => void;
  /** Wewnątrz innej karty (Ustawienia → Konto): bez własnej ramki, oddzielone linią. */
  embedded?: boolean;
}) {
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });

  async function migrate() {
    const backend = await activeBackend(getStore());
    if (!backend) return;
    setPhase({ kind: "running", done: 0, total: pending.total });
    try {
      await migrateDeviceToAccount(getStore(), backend, {
        onProgress: (done, total) => setPhase({ kind: "running", done, total }),
      });
      window.location.reload();
    } catch {
      setPhase({ kind: "error" });
    }
  }

  async function dismiss() {
    const backend = await activeBackend(getStore());
    if (backend) await dismissMigration(getStore(), backend);
    onDismissed?.();
  }

  const Wrapper = embedded ? "div" : Card;
  const wrapperClass = embedded ? "flex flex-col gap-3 border-t border-line pt-5" : "flex flex-col gap-3";
  const held = heldCount(pending.heldForConsent);

  // Wszystko, co wolno, jest już na koncie — zostały tylko wpisy bez zgody: sama informacja, bez przycisków.
  if (pending.total === 0) {
    return (
      <Wrapper className={wrapperClass} data-testid="migration-held">
        <SectionTitle size="lg">{t("auth.account.migrate.heldTitle")}</SectionTitle>
        <p className="max-w-prose text-md text-muted">{tp("auth.account.migrate.held", held)}</p>
      </Wrapper>
    );
  }

  return (
    <Wrapper className={wrapperClass} data-testid="migration-card">
      <SectionTitle size="lg">{t("auth.account.migrate.title")}</SectionTitle>
      <p className="max-w-prose text-md text-muted">
        {t("auth.account.migrate.lead", { records: tp("settings.data.records", pending.total) })}
      </p>
      {held > 0 ? (
        <p className="max-w-prose text-sm text-muted">{tp("auth.account.migrate.held", held)}</p>
      ) : null}
      {phase.kind === "running" ? (
        <p className="font-numeric text-md text-ink" aria-live="polite">
          {t("auth.account.migrate.progress", { done: phase.done, total: phase.total })}
        </p>
      ) : null}
      {phase.kind === "error" ? (
        <div role="status">
          <Notice tone="warn">{t("auth.account.migrate.error")}</Notice>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button onClick={migrate} disabled={phase.kind === "running"}>
          {t("auth.account.migrate.action")}
        </Button>
        <Button variant="secondary" onClick={dismiss} disabled={phase.kind === "running"}>
          {t("auth.account.migrate.dismiss")}
        </Button>
      </div>
    </Wrapper>
  );
}

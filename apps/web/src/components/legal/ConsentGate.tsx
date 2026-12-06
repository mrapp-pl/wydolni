"use client";

import Link from "next/link";
import { useId, useState, type ReactNode } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { Loading } from "@/components/plan/ui";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { legalPath } from "@/lib/legal-links";
import { consentText, useConsents } from "./useConsents";
import { Notice } from "@/components/ui/Notice";

/** Moduły z Danymi o zdrowiu (zaproszenia, kafelki celów). */
export type GatedPurpose = "health_data" | "nutrition_data";
/** Wszystko, co może zamknąć bramka zgody — moduły i funkcje AI. */
export type GatePurpose = GatedPurpose | "ai_features";

/**
 * Moduł z Danymi o zdrowiu (art. 9 RODO) widoczny dopiero po osobnej zgodzie. Bez zgody: krótka informacja,
 * puste pole zgody i „Włącz moduł”; po zgodzie od razu treść modułu (informacja nie wraca). Po wycofaniu zgody
 * w Ustawieniach moduł znów jest zamknięty, więc nie zapisuje nowych danych.
 *
 *   <ConsentGate purpose="nutrition_data"><NutritionScreen /></ConsentGate>
 *
 * `fallback` — co pokazać bez zgody zamiast informacji z polem zgody (np. `null` dla drugiej części tego samego
 * modułu na ekranie albo krótkie zaproszenie na „Dziś”). Treść modułu i tak się nie pokaże.
 */
export function ConsentGate({ purpose, fallback, children }: { purpose: GatePurpose; fallback?: ReactNode; children: ReactNode }) {
  const { states, onAccount, grant } = useConsents();
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const titleId = useId();
  const boxId = useId();
  const errorId = useId();

  if (states?.[purpose].granted) return <>{children}</>;
  if (fallback !== undefined) return <>{states ? fallback : null}</>;
  if (!states) return <Loading text={t("common.loading")} />;

  async function enable() {
    if (!checked) {
      setError(t("legal.gate.checkRequired"));
      return;
    }
    setBusy(true);
    try {
      await grant(purpose);
    } catch {
      setError(t("legal.settings.consents.error"));
      setBusy(false);
    }
  }

  const withdrawn = states[purpose].at !== null;
  return (
    <Card aria-labelledby={titleId} className="flex max-w-prose flex-col gap-4">
      <h2 id={titleId} className="text-lg font-semibold text-ink">
        {t(`legal.gate.${purpose}.title`)}
      </h2>
      {withdrawn ? <Notice tone="info">{t("legal.gate.withdrawn")}</Notice> : null}
      {/* Pełne objaśnienie pod rozwinięciem (układ, nie treść): sama treść zgody przy polu zostaje zawsze widoczna. */}
      <details className="group text-md text-ink">
        <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 font-semibold text-accent underline underline-offset-2 marker:hidden [&::-webkit-details-marker]:hidden">
          {t("legal.gate.more")}
        </summary>
        <div className="flex flex-col gap-2 pb-2">
          <p>{t(purpose === "ai_features" ? "legal.gate.ai_features.lead" : "legal.gate.lead")}</p>
          <p className="text-sm text-muted">
            {t(`legal.consents.${purpose}.covers`)} {t(onAccount ? "legal.gate.account" : "legal.gate.local")}
          </p>
        </div>
      </details>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void enable();
        }}
      >
        {/* Pole domyślnie puste (art. 7 RODO); długa treść zgody, więc pole przy pierwszej linii, nie na środku. */}
        <div className="flex flex-col gap-1">
          <label htmlFor={boxId} className="flex min-h-10 pointer-coarse:min-h-11 items-start gap-3 text-md text-ink">
            <input
              id={boxId}
              type="checkbox"
              className="mt-0.5 size-5 shrink-0 accent-[var(--accent)]"
              checked={checked}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? errorId : undefined}
              onChange={(e) => {
                setChecked(e.target.checked);
                setError(null);
              }}
            />
            <span>{consentText(purpose)}</span>
          </label>
          {error ? (
            <p id={errorId} role="alert" className="pl-8 text-sm text-bad">
              {error}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <Button type="submit" disabled={busy}>
            {t(purpose === "ai_features" ? "legal.gate.ai_features.enable" : "legal.gate.enable")}
          </Button>
          <Link href={legalPath("privacy_policy")} className="inline-flex min-h-10 pointer-coarse:min-h-11 items-center text-md text-accent underline underline-offset-2">
            {t("legal.gate.policy")}
          </Link>
        </div>
      </form>
    </Card>
  );
}

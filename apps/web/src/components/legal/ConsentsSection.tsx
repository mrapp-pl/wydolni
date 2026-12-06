"use client";

import { useId, useState } from "react";
import { CONSENTS, consentListed, type ConsentPurpose } from "@wydolni/core/legal-documents";
import { CONSENT_DATA_MODULES, type ConsentState, type WithdrawResult } from "@wydolni/data/consents";
import { t } from "@wydolni/ui-tokens/i18n";
import { consentModeText as modeText, consentWithdrawEffect as withdrawEffect, consentWithdrawMessage } from "@wydolni/ui-tokens/i18n/consents";
import { Loading, SectionTitle } from "@/components/plan/ui";
import { Button } from "@/components/ui/Button";
import { DangerPanel } from "@/components/ui/DangerPanel";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { formatLegalDate } from "@/lib/legal-links";
import { consentText, useConsents } from "./useConsents";
import { Notice } from "@/components/ui/Notice";

type Message = { tone: "ok" | "warn"; text: string } | null;

/** Marketing wymaga adresu e-mail, a więc konta — w trybie lokalnym tylko stan „nie wyrażono”. */
const needsAccount = (purpose: ConsentPurpose) => purpose === "marketing_email";

function withdrawMessage(result: WithdrawResult): NonNullable<Message> {
  const { ok, text } = consentWithdrawMessage(result);
  return { tone: ok ? "ok" : "warn", text };
}

function Status({ state }: { state: ConsentState }) {
  if (state.granted && state.at) {
    return (
      <p className="flex items-center gap-2 text-md text-ink">
        <Icon name="check" size={18} className="shrink-0 text-ok" />
        {t("legal.settings.consents.granted", { date: formatLegalDate(state.at) })}
      </p>
    );
  }
  return (
    <p className="text-md text-muted">
      {state.at ? t("legal.settings.consents.withdrawn", { date: formatLegalDate(state.at) }) : t("legal.settings.consents.never")}
    </p>
  );
}

function ConsentRow({ state, onAccount, onGrant, onWithdraw, onDelete }: {
  state: ConsentState;
  onAccount: boolean;
  onGrant: () => Promise<void>;
  onWithdraw: () => Promise<WithdrawResult>;
  onDelete: () => Promise<number>;
}) {
  const { purpose } = state;
  const [step, setStep] = useState<"idle" | "withdraw" | "delete">("idle");
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);
  const nameId = useId();
  const hasData = CONSENT_DATA_MODULES[purpose].length > 0;

  async function run(action: () => Promise<Message>) {
    setBusy(true);
    try {
      setMessage(await action());
    } catch {
      setMessage({ tone: "warn", text: t("legal.settings.consents.error") });
    } finally {
      setBusy(false);
      setStep("idle");
    }
  }

  return (
    <li aria-labelledby={nameId} className="flex flex-col gap-3 border-t border-line pt-6 first:border-t-0 first:pt-0">
      <div className="flex flex-col gap-1">
        <h3 id={nameId} className="text-md font-semibold text-ink">
          {t(`legal.consents.${purpose}.name`)}
        </h3>
        <p className="max-w-prose text-sm text-muted">{t(`legal.consents.${purpose}.covers`)}</p>
      </div>
      <Status state={state} />

      {message ? (
        <div role="status">
          <Notice tone={message.tone}>{message.text}</Notice>
        </div>
      ) : null}

      {state.granted ? (
        step === "withdraw" ? (
          <div className="flex flex-col gap-3 rounded-control border border-line bg-zebra p-4">
            <p className="max-w-prose text-md text-ink">{withdrawEffect(purpose, onAccount)}</p>
            {hasData ? <p className="max-w-prose text-sm text-muted">{modeText("exportHint", onAccount)}</p> : null}
            <div className="flex flex-wrap gap-2">
              <Button
                variant={onAccount && hasData ? "danger" : "secondary"}
                disabled={busy}
                onClick={() => void run(async () => withdrawMessage(await onWithdraw()))}
              >
                {modeText("confirmWithdraw", onAccount && hasData)}
              </Button>
              <Button variant="ghost" onClick={() => setStep("idle")}>
                {t("legal.settings.consents.cancel")}
              </Button>
            </div>
          </div>
        ) : (
          <Button
            variant="secondary"
            className="self-start"
            onClick={() => {
              setMessage(null);
              setStep("withdraw");
            }}
          >
            {t("legal.settings.consents.withdraw")}
          </Button>
        )
      ) : needsAccount(purpose) ? (
        <p className="max-w-prose text-sm text-muted">{t("legal.settings.consents.needsAccount")}</p>
      ) : (
        <div className="flex flex-col gap-3">
          {/* Pełna treść zgody przed przyciskiem — to ją hashujemy jako dowód (`text_hash`). */}
          <blockquote className="max-w-prose border-l-2 border-line pl-4 text-sm text-ink">{consentText(purpose)}</blockquote>
          <Button
            variant="secondary"
            className="self-start whitespace-normal"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                await onGrant();
                return { tone: "ok", text: t("legal.settings.consents.grantedDone") };
              })
            }
          >
            {t("legal.settings.consents.grant")}
          </Button>
        </div>
      )}

      {!state.granted && hasData ? (
        step === "delete" ? (
          <DangerPanel>
            <p className="text-md text-ink">{modeText("deleteConfirm", onAccount)}</p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="danger"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    const removed = await onDelete();
                    return { tone: "ok", text: modeText(removed > 0 ? "deleted" : "nothingToDelete", onAccount) };
                  })
                }
              >
                {t("settings.data.delete.confirmAction")}
              </Button>
              <Button variant="ghost" onClick={() => setStep("idle")}>
                {t("legal.settings.consents.cancel")}
              </Button>
            </div>
          </DangerPanel>
        ) : (
          <Button
            variant="danger"
            className="self-start whitespace-normal"
            onClick={() => {
              setMessage(null);
              setStep("delete");
            }}
          >
            {t(`legal.consents.${purpose}.deleteAction`)}
          </Button>
        )
      ) : null}
    </li>
  );
}

/** Ustawienia → Zgody: stan każdej zgody, wyrażenie, wycofanie (ze skutkiem) i usunięcie danych modułu. */
export function ConsentsSection() {
  const { states, onAccount, grant, withdraw, deleteData } = useConsents();
  const titleId = useId();
  return (
    <Card aria-labelledby={titleId} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <div id={titleId}>
          <SectionTitle>{t("legal.settings.consents.title")}</SectionTitle>
        </div>
        <p className="max-w-prose text-md text-muted">{t("legal.settings.consents.lead")}</p>
      </div>
      {!states ? (
        <Loading text={t("common.loading")} />
      ) : (
        <ul className="flex flex-col gap-4" data-testid="consents">
          {CONSENTS.filter(({ purpose }) => consentListed(purpose, states[purpose].granted)).map(({ purpose }) => (
            <ConsentRow
              key={purpose}
              state={states[purpose]}
              onAccount={onAccount}
              onGrant={() => grant(purpose)}
              onWithdraw={() => withdraw(purpose)}
              onDelete={() => deleteData(purpose)}
            />
          ))}
        </ul>
      )}
      <p className="max-w-prose border-t border-line pt-4 text-sm text-muted">{t("legal.settings.consents.evidence")}</p>
    </Card>
  );
}

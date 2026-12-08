"use client";

import { TEXTAREA_CLASS } from "@/components/ui/layout";
import { useId, useState } from "react";
import { formatDecimal, parseDecimal } from "@wydolni/core/calculators";
import {
  PACE_GROUPS_MAX,
  PACE_GROUPS_MAX_ROWS,
  PACE_GROUPS_MIN,
  formatPaceGroupsText,
  parseResultList,
  splitIntoPaceGroups,
  type ResultRowIssue,
} from "@wydolni/core/pace-groups";
import { formatDuration } from "@wydolni/core/time";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { PrintFooter } from "@/components/site/PrintFooter";
import { Button } from "@/components/ui/Button";
import { useTransientState } from "@/components/ui/useTransientState";
import { CalcField, SelectField } from "./fields";
import { CARD_SURFACE } from "@/components/ui/Card";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { EmptyState } from "@/components/ui/EmptyState";

const groupOptions = Array.from({ length: PACE_GROUPS_MAX - PACE_GROUPS_MIN + 1 }, (_, i) => String(PACE_GROUPS_MIN + i)).map((value) => ({ value, label: value }));

/** „Grupy tempa”: wklejona lista wyników → 2–5 grup ze składem i tempem. Dane tylko w stanie komponentu (bez URL, zapisu i wysyłki). */
export function PaceGroupsTool() {
  const listId = useId();
  const hintId = `${listId}-hint`;
  const [text, setText] = useState("");
  const [groups, setGroups] = useState("3");
  const [distance, setDistance] = useState("3");
  const [message, setMessage] = useTransientState("");

  const parsed = parseResultList(text);
  const km = parseDecimal(distance);
  const distanceKm = km !== null && km >= 0.1 && km <= 100 ? km : null;
  const split =
    parsed.rows.length > 0
      ? splitIntoPaceGroups(parsed.rows, { groups: Number(groups), ...(distanceKm !== null ? { distanceKm } : {}) })
      : null;

  const copy = async () => {
    if (!split) return;
    const text = formatPaceGroupsText(split, {
      group: (label) => t("calc.paceGroups.textGroup", { label }),
      pace: (pace) => t("calc.paceGroups.textPace", { pace }),
      noName: (line) => t("calc.paceGroups.noName", { line }),
    });
    try {
      await navigator.clipboard.writeText(text);
      setMessage(t("calc.paceGroups.copied"));
    } catch {
      setMessage(t("calc.paceGroups.copyFailed"));
    }
  };

  return (
    <div className="print-area flex flex-col gap-6">
      <p className="hidden text-lg font-bold print:block">{t("calc.paceGroups.printTitle")}</p>
      <div className="flex flex-col gap-4 print:hidden">
        <div className="flex flex-col gap-1">
          <label htmlFor={listId} className="text-sm font-medium text-ink">
            {t("calc.paceGroups.listLabel")}
          </label>
          <textarea
            id={listId}
            aria-describedby={hintId}
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={8}
            autoComplete="off"
            spellCheck={false}
            placeholder={t("calc.paceGroups.listPlaceholder")}
            className={`font-numeric min-h-40 ${TEXTAREA_CLASS}`}
          />
          <p id={hintId} className="text-sm text-muted">
            {t("calc.paceGroups.listHint")}
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField label={t("calc.paceGroups.groupsLabel")} value={groups} options={groupOptions} onChange={setGroups} />
          <CalcField
            label={t("calc.paceGroups.distanceLabel")}
            hint={t("calc.paceGroups.distanceHint")}
            value={distance}
            onChange={setDistance}
            error={t("calc.paceGroups.distanceError")}
            valid={distanceKm !== null}
            inputMode="decimal"
          />
        </div>
      </div>

      {parsed.errors.length > 0 ? (
        <div role="status" className="flex flex-col gap-1 text-sm text-ink">
          <h2 className="font-semibold">{t("calc.paceGroups.errorsTitle")}</h2>
          <ul className="list-disc pl-5">
            {parsed.errors.map((e) => (
              <li key={e.line}>{t("calc.paceGroups.errorLine", { line: e.line, reason: t(`calc.paceGroups.issue.${e.issue satisfies ResultRowIssue}`, { max: PACE_GROUPS_MAX_ROWS }) })}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {split ? (
        <div className="flex flex-col gap-4">
          <p className="text-md text-ink" role="status">
            {t("calc.paceGroups.summary", { people: tp("calc.paceGroups.summaryPeople", parsed.rows.length), groups: tp("calc.paceGroups.summaryGroups", split.length) })}
          </p>
          <ul className="grid gap-4 sm:grid-cols-2">
            {split.map((g) => (
              <li key={g.label} className={`${CARD_SURFACE} flex flex-col gap-2 p-4`}>
                <SectionTitle size="lg">{t("calc.paceGroups.groupHeading", { label: g.label })}</SectionTitle>
                <p className="font-numeric text-md text-ink">
                  {g.paceLabel ? t("calc.paceGroups.paceLine", { pace: g.paceLabel }) : null}
                </p>
                <p className="font-numeric text-sm text-muted">
                  {t("calc.paceGroups.people", { count: formatDecimal(g.members.length, 0) })} · {t("calc.paceGroups.timesLine", { fastest: formatDuration(g.fastestS), slowest: formatDuration(g.slowestS) })}
                </p>
                <ol className="font-numeric text-md text-ink">
                  {g.members.map((m) => (
                    <li key={m.line}>
                      {m.name ?? t("calc.paceGroups.noName", { line: m.line })} — {formatDuration(m.seconds)}
                    </li>
                  ))}
                </ol>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted">{t("calc.paceGroups.note")}</p>
          <div className="flex flex-wrap items-center gap-3 print:hidden">
            <Button type="button" onClick={() => window.print()}>
              {t("calc.paceGroups.print")}
            </Button>
            <Button type="button" variant="secondary" onClick={copy}>
              {t("calc.paceGroups.copy")}
            </Button>
            <span role="status" className="text-sm text-muted">{message}</span>
          </div>
        </div>
      ) : (
        <div className="print:hidden">
          <EmptyState icon="calculators" text={t("calc.paceGroups.empty")} />
        </div>
      )}
      <p className="text-sm text-muted print:hidden">{t("calc.paceGroups.privacy")}</p>
      <PrintFooter path="/narzedzia/grupy-tempa" />
    </div>
  );
}

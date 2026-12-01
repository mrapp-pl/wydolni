"use client";

import { useState } from "react";
import { formatDecimal } from "@wydolni/core/calculators";
import { handicapStart, meetingPoint } from "@wydolni/core/handicap-start";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, numberValue, paceValue, Segmented } from "./fields";
import { ResultEmpty, ResultHero, ResultList } from "./results";
import { ShareResult, useLinkState } from "./share";

type Mode = "start" | "meeting";

/** Start z handicapem: dwa tempa i dystans → opóźnienie startu szybszej osoby albo punkt spotkania. Liczy @wydolni/core. */
export function HandicapCalc() {
  const base = "calc.calculators.handicap";
  const [mode, setMode] = useState<Mode>("start");
  const [paceA, setPaceA] = useState("");
  const [paceB, setPaceB] = useState("");
  const [km, setKm] = useState("");

  useLinkState("handicap", (s) => {
    setMode(s.mode === "meeting" ? "meeting" : "start");
    setPaceA(s.paceA ?? "");
    setPaceB(s.paceB ?? "");
    setKm(s.km ?? "");
  });

  const a = paceValue(paceA, "km");
  const b = paceValue(paceB, "km");
  const d = numberValue(km, 0, 1000);
  const ready = a !== null && b !== null && d !== null;
  const start = ready && mode === "start" ? handicapStart(a, b, d) : null;
  const meet = ready && mode === "meeting" ? meetingPoint(a, b, d) : null;

  const heroLabel = start
    ? start.fasterRunner === "a"
      ? t(`${base}.resultDelayA`)
      : start.fasterRunner === "b"
        ? t(`${base}.resultDelayB`)
        : t(`${base}.resultEven`)
    : "";

  return (
    <CalcLayout
      inputs={
        <>
          <Segmented
            label={t(`${base}.modeLabel`)}
            value={mode}
            onChange={setMode}
            options={[
              { value: "start", label: t(`${base}.modeStart`) },
              { value: "meeting", label: t(`${base}.modeMeeting`) },
            ]}
          />
          <CalcField label={t(`${base}.paceA`)} value={paceA} onChange={setPaceA} placeholder={t("calc.common.pacePlaceholder")} error={t("calc.common.errors.pace")} valid={a !== null} />
          <CalcField label={t(`${base}.paceB`)} value={paceB} onChange={setPaceB} placeholder={t("calc.common.pacePlaceholder")} error={t("calc.common.errors.pace")} valid={b !== null} />
          <CalcField label={t(`${base}.kmLabel`)} value={km} onChange={setKm} error={t(`${base}.kmError`)} valid={d !== null} inputMode="decimal" />
        </>
      }
      result={
        start || meet ? (
          <div className="flex flex-col gap-4">
            {start ? (
              <>
                <ResultHero label={heroLabel} value={start.fasterRunner === "none" ? "0:00" : formatDuration(start.delaySeconds)} />
                <ResultList items={[{ label: t(`${base}.finish`), value: formatDuration(start.finishSeconds) }]} />
              </>
            ) : null}
            {meet ? (
              <>
                <ResultHero label={t(`${base}.meetFromA`)} value={formatDecimal(meet.fromAKm, 1)} unit={t("calc.common.km")} />
                <ResultList
                  items={[
                    { label: t(`${base}.meetFromB`), value: formatDecimal(meet.fromBKm, 1), unit: t("calc.common.km") },
                    { label: t(`${base}.meetAfter`), value: formatDuration(meet.meetAfterSeconds) },
                  ]}
                />
              </>
            ) : null}
            <ShareResult id="handicap" state={{ mode, paceA, paceB, km }} />
          </div>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}

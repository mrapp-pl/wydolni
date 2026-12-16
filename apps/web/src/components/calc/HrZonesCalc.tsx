"use client";

import { useState } from "react";
import { estimateHrmax } from "@wydolni/core/calculators";
import { karvonenZones, resolveHrZones } from "@wydolni/core/zones";
import { t } from "@wydolni/ui-tokens/i18n";
import { Disclosure } from "@/components/ui/Disclosure";
import { CalcField, CalcLayout, numberValue, Segmented } from "./fields";
import { formatHrRange } from "./format";
import { ResultEmpty, ResultHero, ResultNote, ResultTable } from "./results";

type Mode = "hrmax" | "karvonen" | "lthr" | "lab";

const hrValue = (text: string) => {
  const n = numberValue(text, 79.5, 230);
  return n === null ? null : Math.round(n);
};

function HrField({ label, hint, value, onChange }: { label: string; hint?: string; value: string; onChange: (v: string) => void }) {
  return (
    <CalcField label={label} hint={hint} value={value} onChange={onChange} error={t("calc.common.errors.hr")} valid={hrValue(value) !== null} inputMode="numeric" />
  );
}

export function HrZonesCalc() {
  const [mode, setMode] = useState<Mode>("hrmax");
  const [hrmax, setHrmax] = useState("");
  const [age, setAge] = useState("");
  const [rest, setRest] = useState("");
  const [lthr, setLthr] = useState("");
  const [lt1, setLt1] = useState("");
  const [lt2, setLt2] = useState("");

  const measuredHrmax = hrValue(hrmax);
  const ageYears = numberValue(age, 0, 200);
  const estimated = mode === "hrmax" && measuredHrmax === null && ageYears !== null ? estimateHrmax(ageYears) : null;
  const effectiveHrmax = measuredHrmax ?? estimated ?? undefined;
  const lab = { lt1: hrValue(lt1), lt2: hrValue(lt2) };
  const labOrderError = mode === "lab" && lab.lt1 !== null && lab.lt2 !== null && lab.lt1 >= lab.lt2;

  const restHr = hrValue(rest);
  const restOrderError = mode === "karvonen" && measuredHrmax !== null && restHr !== null && restHr >= measuredHrmax;
  const karvonen = mode === "karvonen" && measuredHrmax !== null && restHr !== null ? karvonenZones(measuredHrmax, restHr) : null;

  const set =
    mode === "hrmax"
      ? effectiveHrmax !== undefined
        ? resolveHrZones({ hrmax: effectiveHrmax })
        : null
      : mode === "lthr"
        ? hrValue(lthr) !== null
          ? resolveHrZones({ lthr: hrValue(lthr)!, hrmax: measuredHrmax ?? undefined })
          : null
        : lab.lt1 !== null && lab.lt2 !== null && !labOrderError
          ? resolveHrZones({ lab: { lt1: lab.lt1, lt2: lab.lt2 }, hrmax: measuredHrmax ?? undefined })
          : null;

  const heroValue = mode === "hrmax" ? effectiveHrmax : mode === "lthr" ? hrValue(lthr) : lab.lt2;
  const heroLabel = mode === "hrmax" ? "HRmax" : mode === "lthr" ? "LTHR" : "LT2";

  return (
    <CalcLayout
      inputs={
        <>
          <Segmented
            label={t("calc.calculators.hrZones.basedOn")}
            value={mode}
            onChange={setMode}
            options={(["hrmax", "karvonen", "lthr", "lab"] as const).map((v) => ({ value: v, label: t(`calc.calculators.hrZones.modes.${v}`) }))}
          />
          {mode === "hrmax" ? (
            <>
              <HrField label={t("calc.calculators.hrZones.hrmax")} hint={t("calc.calculators.hrZones.hrmaxHint")} value={hrmax} onChange={setHrmax} />
              <CalcField
                label={t("calc.calculators.hrZones.age")}
                hint={t("calc.calculators.hrZones.ageHint")}
                value={age}
                onChange={setAge}
                error={t("calc.common.errors.age")}
                valid={ageYears !== null && estimateHrmax(ageYears) !== null}
                inputMode="numeric"
              />
            </>
          ) : null}
          {mode === "karvonen" ? (
            <>
              <HrField label={t("calc.calculators.hrZones.hrmax")} hint={t("calc.calculators.hrZones.hrmaxHint")} value={hrmax} onChange={setHrmax} />
              <HrField label={t("calc.calculators.hrZones.restHr")} hint={t("calc.calculators.hrZones.restHrHint")} value={rest} onChange={setRest} />
            </>
          ) : null}
          {mode === "lthr" ? (
            <HrField label={t("calc.calculators.hrZones.lthr")} hint={t("calc.calculators.hrZones.lthrHint")} value={lthr} onChange={setLthr} />
          ) : null}
          {mode === "lab" ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <HrField label={t("calc.calculators.hrZones.lt1")} value={lt1} onChange={setLt1} />
                <HrField label={t("calc.calculators.hrZones.lt2")} value={lt2} onChange={setLt2} />
              </div>
              <p className="-mt-2 text-sm text-muted">{t("calc.calculators.hrZones.labHint")}</p>
            </>
          ) : null}
          {mode === "lthr" || mode === "lab" ? (
            <Disclosure summary={t("calc.common.advanced")}>
              <HrField
                label={t("calc.calculators.hrZones.hrmaxOptional")}
                hint={t("calc.calculators.hrZones.hrmaxFillHint")}
                value={hrmax}
                onChange={setHrmax}
              />
            </Disclosure>
          ) : null}
        </>
      }
      result={
        mode === "karvonen" && karvonen && measuredHrmax !== null && restHr !== null ? (
          <>
            <ResultHero label={t("calc.calculators.hrZones.reserve")} value={String(measuredHrmax - restHr)} unit={t("calc.common.bpm")} />
            <ResultTable
              label={t("calc.calculators.hrZones.name")}
              columns={[
                { label: t("calc.common.zone") },
                { label: `${t("calc.calculators.hrZones.range")} (${t("calc.common.bpm")})`, numeric: true },
                { label: t("calc.calculators.hrZones.reservePct"), numeric: true },
              ]}
              rows={karvonen.map((z) => [
                <span key="z" className="whitespace-nowrap font-semibold">
                  {t("calc.calculators.hrZones.karvonenZone", { n: z.zone })}
                </span>,
                <span key="r" className="font-numeric font-semibold">
                  {t("calc.calculators.hrZones.between", { min: z.min, max: z.max })}
                </span>,
                <span key="p" className="text-sm text-muted">
                  {z.pctMin}–{z.pctMax}%
                </span>,
              ])}
            />
          </>
        ) : restOrderError ? (
          <ResultNote tone="warn">{t("calc.calculators.hrZones.restOrder")}</ResultNote>
        ) : mode === "karvonen" ? (
          <ResultEmpty text={t("calc.calculators.hrZones.empty")} />
        ) : set && heroValue !== null && heroValue !== undefined ? (
          <>
            <ResultHero label={heroLabel} value={String(heroValue)} unit={t("calc.common.bpm")} />
            {estimated !== null ? <ResultNote tone="warn">{t("calc.calculators.hrZones.estimated", { value: estimated })}</ResultNote> : null}
            <ResultTable
              label={t("calc.calculators.hrZones.name")}
              columns={[
                { label: t("calc.common.zone") },
                { label: `${t("calc.calculators.hrZones.range")} (${t("calc.common.bpm")})`, numeric: true },
                { label: t("calc.calculators.hrZones.source") },
              ]}
              rows={set.zones.map((zone) => [
                // The zone name wraps under its code on a 320 px phone, so the value column stays in view (#926).
                <span key="z" className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-numeric font-semibold whitespace-nowrap">{zone.code}</span>
                  <span className="text-muted">{t(`calc.zones.${zone.code}.name`)}</span>
                </span>,
                <span key="r" className="font-semibold">
                  {formatHrRange(zone)}
                </span>,
                <span key="s" className="text-sm text-muted">
                  {t(`calc.calculators.hrZones.sourceNames.${zone.source}`)}
                </span>,
              ])}
            />
          </>
        ) : labOrderError ? (
          <ResultNote tone="warn">{t("calc.calculators.hrZones.labOrder")}</ResultNote>
        ) : (
          <ResultEmpty text={t("calc.calculators.hrZones.empty")} />
        )
      }
    />
  );
}

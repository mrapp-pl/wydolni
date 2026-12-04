"use client";

import { useState } from "react";
import { formatDistance } from "@wydolni/core/calculators";
import { BEEP_LEVELS, BEEP_SHUTTLES_PER_LEVEL, beepLevelTable, beepTestResult } from "@wydolni/core/beep-test";
import { formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, numberValue } from "./fields";
import { ResultEmpty, ResultHero, ResultList, ResultNote, ResultTable } from "./results";

const TABLE = beepLevelTable();

/** Beep test (20 m shuttle run): last level and shuttle → shuttles, distance and speed. Liczy @wydolni/core. */
export function BeepTestCalc() {
  const base = "calc.calculators.beepTest";
  const [level, setLevel] = useState("");
  const [shuttle, setShuttle] = useState("");
  const levelN = numberValue(level, 0, BEEP_LEVELS);
  const maxShuttle = levelN !== null ? BEEP_SHUTTLES_PER_LEVEL[levelN - 1] : undefined;
  const shuttleN = numberValue(shuttle, 0, maxShuttle ?? 16);
  const result = levelN !== null && shuttleN !== null ? beepTestResult(levelN, shuttleN) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <CalcField label={t(`${base}.levelLabel`)} hint={t(`${base}.levelHint`)} value={level} onChange={setLevel} error={t(`${base}.levelError`)} valid={levelN !== null && Number.isInteger(levelN)} inputMode="numeric" />
          <CalcField label={t(`${base}.shuttleLabel`)} hint={t(`${base}.shuttleHint`)} value={shuttle} onChange={setShuttle} error={t(`${base}.shuttleError`)} valid={result !== null} inputMode="numeric" />
        </>
      }
      result={
        <div className="flex flex-col gap-4">
          {result ? (
            <>
              <ResultHero label={t(`${base}.result`)} value={String(result.totalShuttles)} unit={t(`${base}.unit`)} />
              <ResultList
                items={[
                  { label: t(`${base}.distance`), value: `${formatDistance(result.distanceM / 1000, 2)}`, unit: "km" },
                  { label: t(`${base}.distanceM`), value: String(result.distanceM), unit: "m" },
                  { label: t(`${base}.speed`), value: result.speedKmh.toFixed(1).replace(".", ","), unit: "km/h" },
                  { label: t(`${base}.pace`), value: formatPace(result.paceSPerKm), unit: "min/km" },
                ]}
              />
            </>
          ) : (
            <ResultEmpty text={t(`${base}.empty`)} />
          )}
          <ResultTable
            caption={t(`${base}.tableCaption`)}
            columns={[
              { label: t(`${base}.colLevel`) },
              { label: t(`${base}.colSpeed`), numeric: true },
              { label: t(`${base}.colShuttles`), numeric: true },
              { label: t(`${base}.colTotal`), numeric: true },
              { label: t(`${base}.colDistance`), numeric: true },
            ]}
            rows={TABLE.map((row) => [
              <span key="l" className="font-medium">{row.level}</span>,
              row.speedKmh.toFixed(1).replace(".", ","),
              String(row.shuttles),
              String(row.cumulativeShuttles),
              String(row.cumulativeDistanceM),
            ])}
          />
          <ResultNote>{t(`${base}.tableNote`)}</ResultNote>
        </div>
      }
    />
  );
}

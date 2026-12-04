"use client";

import { useState } from "react";
import { formatDecimal } from "@wydolni/core/calculators";
import { personalExponent } from "@wydolni/core/personal-exponent";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcLayout, clockValue, DistanceField, distanceKm, TimeField, type DistanceValue } from "./fields";
import { ResultEmpty, ResultHero, ResultNote, ResultTable } from "./results";
import { ShareResult, useLinkState } from "./share";

/** „Twój wykładnik wytrzymałości”: dwa wyniki na różnych dystansach → własny wykładnik Riegela i prognozy. Liczy @wydolni/core. */
export function PersonalExponentCalc() {
  const base = "calc.calculators.personalExponent";
  const [distA, setDistA] = useState<DistanceValue>({ choice: "5k", custom: "" });
  const [timeA, setTimeA] = useState("");
  const [distB, setDistB] = useState<DistanceValue>({ choice: "hm", custom: "" });
  const [timeB, setTimeB] = useState("");

  useLinkState("personalExponent", (s) => {
    setDistA({ choice: s.distanceA as DistanceValue["choice"], custom: s.distanceACustom ?? "" });
    setTimeA(s.timeA ?? "");
    setDistB({ choice: s.distanceB as DistanceValue["choice"], custom: s.distanceBCustom ?? "" });
    setTimeB(s.timeB ?? "");
  });

  const kmA = distanceKm(distA, "km");
  const kmB = distanceKm(distB, "km");
  const secA = clockValue(timeA);
  const secB = clockValue(timeB);
  const filled = kmA !== null && kmB !== null && secA !== null && secB !== null;
  const result = filled ? personalExponent({ km: kmA, seconds: secA }, { km: kmB, seconds: secB }) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <DistanceField label={t(`${base}.distanceA`)} value={distA} onChange={setDistA} />
          <TimeField label={t(`${base}.timeA`)} value={timeA} onChange={setTimeA} />
          <DistanceField label={t(`${base}.distanceB`)} value={distB} onChange={setDistB} />
          <TimeField label={t(`${base}.timeB`)} value={timeB} onChange={setTimeB} />
        </>
      }
      result={
        result ? (
          <div className="flex flex-col gap-6">
            <ResultHero label={t(`${base}.result`)} value={formatDecimal(result.exponent, 3)} />
            <ResultNote>{t(`${base}.profile.${result.profile}`)}</ResultNote>
            <ResultTable
              caption={t(`${base}.tableCaption`)}
              columns={[{ label: t(`${base}.colDistance`) }, { label: t(`${base}.colPersonal`), numeric: true }, { label: t(`${base}.colStandard`), numeric: true }]}
              rows={result.rows.map((r) => [t(`${base}.distance.${r.id}`), formatDuration(r.personalSeconds), formatDuration(r.standardSeconds)])}
            />
            <ShareResult id="personalExponent" state={{ distanceA: distA.choice, distanceACustom: distA.custom, timeA, distanceB: distB.choice, distanceBCustom: distB.custom, timeB }} />
          </div>
        ) : filled ? (
          <ResultNote tone="warn">{t(`${base}.invalid`)}</ResultNote>
        ) : (
          <ResultEmpty text={t(`${base}.empty`)} />
        )
      }
    />
  );
}

"use client";

import { useState } from "react";
import { courseAdjustedTime, courseTimeRange, COURSE_RANGE_GRADES, parseDecimal } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, clockValue, DistanceField, distanceKm, TimeField, type DistanceValue } from "./fields";
import { formatSignedDuration } from "./format";
import { ResultEmpty, ResultHero, ResultList } from "./results";
import { ShareResult, useLinkState } from "./share";

/** Metry przewyższenia: 0 lub więcej (pusty tekst = brak wartości). */
const meters = (text: string) => {
  const n = parseDecimal(text);
  return n !== null && n <= 10000 ? n : null;
};

export function CourseCalc() {
  const [distance, setDistance] = useState<DistanceValue>({ choice: "10k", custom: "" });
  const [time, setTime] = useState("");
  const [gain, setGain] = useState("");
  const [loss, setLoss] = useState("");

  useLinkState("course", (s) => {
    setDistance({ choice: s.distance as DistanceValue["choice"], custom: s.distanceCustom ?? "" });
    setTime(s.time ?? "");
    setGain(s.gain ?? "");
    setLoss(s.loss ?? "");
  });

  const km = distanceKm(distance, "km");
  const flat = clockValue(time);
  const gainM = meters(gain);
  const lossM = loss.trim() === "" ? undefined : meters(loss);
  const result =
    km !== null && flat !== null && gainM !== null && lossM !== null
      ? courseAdjustedTime({ distanceKm: km, flatTimeSeconds: flat, elevationGainM: gainM, elevationLossM: lossM })
      : null;
  const range =
    km !== null && flat !== null && gainM !== null && lossM !== null
      ? courseTimeRange({ distanceKm: km, flatTimeSeconds: flat, elevationGainM: gainM, elevationLossM: lossM })
      : null;

  return (
    <CalcLayout
      inputs={
        <>
          <DistanceField value={distance} onChange={setDistance} />
          <TimeField
            label={t("calc.calculators.course.flatTime")}
            hint={t("calc.calculators.course.flatTimeHint")}
            value={time}
            onChange={setTime}
          />
          <div className="grid grid-cols-2 gap-3">
            <CalcField
              label={t("calc.calculators.course.gain")}
              value={gain}
              onChange={setGain}
              error={t("calc.common.errors.meters")}
              valid={gainM !== null}
              inputMode="numeric"
            />
            <CalcField
              label={t("calc.calculators.course.loss")}
              value={loss}
              onChange={setLoss}
              error={t("calc.common.errors.meters")}
              valid={lossM !== null}
              inputMode="numeric"
            />
          </div>
          <p className="-mt-2 text-sm text-muted">{t("calc.calculators.course.lossHint")}</p>
        </>
      }
      result={
        result && km !== null ? (
          <>
            <ResultHero label={t("calc.calculators.course.time")} value={formatDuration(result.timeSeconds)} />
            <ShareResult id="course" state={{ distance: distance.choice, distanceCustom: distance.custom, time, gain, loss }} />
            <ResultList
              items={[
                { label: t("calc.calculators.course.correction"), value: formatSignedDuration(result.correctionSeconds) },
                ...(range && gainM! > 0
                  ? [
                      {
                        label: t("calc.calculators.course.range", { gentle: COURSE_RANGE_GRADES.gentle, steep: COURSE_RANGE_GRADES.steep }),
                        value: `${formatDuration(range.fast.timeSeconds)} – ${formatDuration(range.slow.timeSeconds)}`,
                      },
                    ]
                  : []),
                { label: t("calc.calculators.course.pace"), value: formatPace(result.paceSecPerKm), unit: t("calc.common.perKm") },
              ]}
            />
          </>
        ) : (
          <ResultEmpty text={t("calc.calculators.course.empty")} />
        )
      }
    />
  );
}

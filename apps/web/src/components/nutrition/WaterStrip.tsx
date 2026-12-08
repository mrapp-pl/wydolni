import { waterStrip } from "@wydolni/core/water";
import { t } from "@wydolni/ui-tokens/i18n";
import { fmt, dayLabel } from "./format";
import type { DayData, DayModel } from "./model";

type Props = { data: DayData; model: DayModel };

/** 7 dni wody względem celu: puste dni to luki (nie zero), kropka oznacza dzień z treningiem. */
export function WaterStrip({ data, model }: Props) {
  const days = waterStrip({
    endDate: data.day,
    water: data.waterRows,
    trainingDates: data.trainingDates,
    targetMl: model.waterTargetMl,
  });
  // Seven identical empty blocks read as a broken chart, so with no entries at all the strip is one calm line.
  const hasAny = days.some((d) => d.ml !== null);
  return (
    <section
      className="flex flex-col gap-2"
      aria-labelledby="water-strip-title"
    >
      <h3 id="water-strip-title" className="text-sm font-semibold text-ink">
        {t("nutrition.water.strip.title")}
      </h3>
      {!hasAny ? (
        <p
          className="rounded-card bg-lane px-3 py-2 text-xs text-muted"
          data-testid="water-strip-empty"
        >
          {t("nutrition.water.strip.empty")}
        </p>
      ) : (
        <ol className="grid grid-cols-7 gap-1.5">
          {days.map((d) => {
            const label = t("nutrition.water.strip.dayLabel", {
              day: dayLabel(d.date, {
                weekday: "long",
                day: "numeric",
                month: "long",
              }),
              value:
                d.ml === null
                  ? t("nutrition.water.strip.none")
                  : `${fmt(d.ml, 0)} ml`,
              training: d.training
                ? `, ${t("nutrition.water.strip.training")}`
                : "",
            });
            const pct =
              d.ratio === null ? 0 : Math.max(0, Math.min(1, d.ratio)) * 100;
            return (
              <li
                key={d.date}
                className="flex min-w-0 flex-col items-center gap-1"
                aria-label={label}
              >
                <div
                  className={[
                    "flex h-14 w-full items-end overflow-hidden rounded-sm bg-lane",
                    d.isToday ? "ring-2 ring-body" : "",
                  ].join(" ")}
                  aria-hidden="true"
                >
                  {d.ml !== null ? (
                    <div
                      className="w-full bg-body"
                      style={{ height: `${Math.max(pct, d.ml > 0 ? 6 : 0)}%` }}
                    />
                  ) : null}
                </div>
                <span
                  className={[
                    "text-xs",
                    d.isToday ? "font-semibold text-ink" : "text-muted",
                  ].join(" ")}
                  aria-hidden="true"
                >
                  {dayLabel(d.date, { weekday: "short" })}
                </span>
                <span
                  className={[
                    "size-1.5 rounded-pill",
                    d.training ? "bg-move" : "bg-transparent",
                  ].join(" ")}
                  aria-hidden="true"
                />
              </li>
            );
          })}
        </ol>
      )}
      {hasAny ? (
        <p className="text-xs text-muted">
          {t("nutrition.water.strip.legend")}
        </p>
      ) : null}
    </section>
  );
}

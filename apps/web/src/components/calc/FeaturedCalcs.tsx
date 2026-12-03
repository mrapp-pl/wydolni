import { carbsTarget } from "@wydolni/core/fueling";
import { kmEffort, raceDistanceKm, solvePaceTimeDistance } from "@wydolni/core/calculators";
import { predictRace } from "@wydolni/core/predict";
import { t10kFromResult, trainingPaces } from "@wydolni/core/paces";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CardGrid, CardGridItem } from "@/components/ui/CardGrid";
import { Icon, type IconName } from "@/components/ui/Icon";
import { ToolCard } from "@/components/ui/ToolCard";
import { FEATURED } from "./goals";
import { calcById, type CalcId } from "./registry";

/** Example inputs; every shown number is computed by `@wydolni/core`. */
const EXAMPLE_10K_S = 50 * 60;

/** Example result for a featured tool (value only; null = tool has no example, card is skipped). */
export function featuredExample(id: CalcId): string | null {
  switch (id) {
    case "pace": {
      const r = solvePaceTimeDistance({ solveFor: "pace", distanceKm: 10, timeSeconds: EXAMPLE_10K_S });
      return r ? formatPace(r.paceSecPerKm) : null;
    }
    case "predict": {
      const p = predictRace(EXAMPLE_10K_S, 10, raceDistanceKm("hm"));
      return p ? formatDuration((p.range.fast + p.range.slow) / 2) : null;
    }
    case "trainingPaces": {
      const t10k = t10kFromResult({ kind: "10k", timeSeconds: EXAMPLE_10K_S });
      if (t10k === null) return null;
      const e = trainingPaces(t10k).E;
      return `${formatPace(e.fast)}–${formatPace(e.slow)}`;
    }
    case "kmEffort": {
      const k = kmEffort(30, 1200);
      return k ? String(Math.round(k.effortKm)) : null;
    }
    case "gels": {
      const c = carbsTarget(3.5 * 3600);
      return c.range ? `${c.range.min}–${c.range.max}` : null;
    }
    default:
      return null;
  }
}

const ICON: Partial<Record<CalcId, IconName>> = { pace: "clock", predict: "trends", trainingPaces: "run", kmEffort: "goals", gels: "nutrition" };

/** 4–6 featured tools as rich cards (benefit + computed example). `basePath` = /kalkulatory or /app/kalkulatory. */
export function FeaturedCalcs({ basePath }: { basePath: string }) {
  const items = FEATURED.flatMap((id, i) => {
    const value = featuredExample(id);
    return value === null ? [] : [{ id, value, i }];
  });
  return (
    <section aria-labelledby="calc-featured" className="flex flex-col gap-3" data-search-hide>
      <h2 id="calc-featured" className="text-lg font-semibold text-ink">
        {t("calc.hub.featuredTitle")}
      </h2>
      <CardGrid>
        {items.map(({ id, value, i }) => {
          const copy = (k: "benefit" | "example" | "unit") => t(`calc.hub.featured.${id as "pace"}.${k}`);
          return (
            <CardGridItem key={id}>
              <ToolCard
                href={`${basePath}/${calcById(id).slug}`}
                title={t(`calc.calculators.${id}.name`)}
                benefit={copy("benefit")}
                exampleLabel={`${t("calc.hub.exampleLabel")}: ${copy("example")}`}
                exampleValue={value}
                exampleUnit={copy("unit") || undefined}
                icon={<Icon name={ICON[id] ?? "calculators"} size={20} />}
                seed={i}
              />
            </CardGridItem>
          );
        })}
      </CardGrid>
    </section>
  );
}

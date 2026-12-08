import { calcExample } from "@wydolni/core/calc-examples";
import { t } from "@wydolni/ui-tokens/i18n";
import { CardGrid, CardGridItem } from "@/components/ui/CardGrid";
import { Icon, type IconName } from "@/components/ui/Icon";
import { ToolCard } from "@/components/ui/ToolCard";
import { FEATURED } from "./goals";
import { calcById, type CalcId } from "./registry";

const ICON: Partial<Record<CalcId, IconName>> = { pace: "clock", predict: "trends", trainingPaces: "run", kmEffort: "goals", gels: "nutrition" };

/** 4–6 featured tools as rich cards (benefit + computed example). `basePath` = /kalkulatory or /app/kalkulatory. */
export function FeaturedCalcs({ basePath }: { basePath: string }) {
  const items = FEATURED.flatMap((id) => {
    const value = calcExample(id);
    return value === null ? [] : [{ id, value }];
  });
  return (
    <section aria-labelledby="calc-featured" className="flex flex-col gap-3" data-search-hide>
      <h2 id="calc-featured" className="text-lg font-semibold text-ink">
        {t("calc.hub.featuredTitle")}
      </h2>
      <CardGrid>
        {items.map(({ id, value }, i) => {
          const copy = (k: "benefit" | "example" | "unit") => t(`calc.hub.featured.${id as "pace"}.${k}`);
          return (
            <CardGridItem key={id} fillRow={items.length % 2 === 1 && i === items.length - 1 ? "sm" : false}>
              <ToolCard
                href={`${basePath}/${calcById(id).slug}`}
                title={t(`calc.calculators.${id}.name`)}
                benefit={copy("benefit")}
                exampleLabel={`${t("calc.hub.exampleLabel")}: ${copy("example")}`}
                exampleValue={value}
                exampleUnit={copy("unit")}
                icon={<Icon name={ICON[id] ?? "calculators"} size={20} />}
              />
            </CardGridItem>
          );
        })}
      </CardGrid>
    </section>
  );
}

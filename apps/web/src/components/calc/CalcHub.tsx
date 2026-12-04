import { t } from "@wydolni/ui-tokens/i18n";
import { CardGrid, CardGridItem } from "@/components/ui/CardGrid";
import { GoalTile } from "@/components/ui/GoalTile";
import { Icon, type IconName } from "@/components/ui/Icon";
import { CalcSearch } from "./CalcSearch";
import { FeaturedCalcs } from "./FeaturedCalcs";
import { FavouriteCalcs } from "./FavouriteCalcs";
import { RecentCalcs } from "./RecentCalcs";
import { CALC_GOALS, GOAL_PREVIEW, GOAL_TONE, calcsForGoal, goalOf, type CalcGoal } from "./goals";
import { CALCULATORS } from "./registry";

const GOAL_ICON: Record<CalcGoal, IconName> = { before: "races", training: "run", paceTime: "clock", trail: "goals", fuelGear: "nutrition" };
const GOAL_PREFIX = "goal-";

/**
 * Calculators hub (public and panel): search → goal tiles → featured tools with a computed example →
 * recently used → every tool by goal in disclosures. The full list stays in the HTML (no JS needed).
 */
export function CalcHub({ basePath }: { basePath: string }) {
  const items = CALCULATORS.map((c) => ({
    id: c.id,
    slug: c.slug,
    group: goalOf(c.id),
    name: t(`calc.calculators.${c.id}.name`),
    description: t(`calc.calculators.${c.id}.description`),
  }));
  const goalNames = Object.fromEntries(CALC_GOALS.map((g) => [g, t(`calc.hub.goals.${g}.name`)]));
  const tiles = (
    <div className="flex flex-col gap-8">
      <FavouriteCalcs items={items.map(({ id, slug, name }) => ({ id, slug, name }))} basePath={basePath} title={t("calc.hub.favouritesTitle")} />
      <RecentCalcs items={items.map(({ id, slug, name }) => ({ id, slug, name }))} basePath={basePath} title={t("calc.hub.recentTitle")} />
      <section aria-labelledby="calc-goals" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="calc-goals" className="text-lg font-semibold text-ink">
            {t("calc.hub.goalsTitle")}
          </h2>
          <p className="text-md text-muted">{t("calc.hub.goalsLead")}</p>
        </div>
        <CardGrid aria-label={t("calc.hub.goalNavLabel")}>
          {CALC_GOALS.map((g) => (
            <CardGridItem key={g}>
              <GoalTile
                href={`#${GOAL_PREFIX}${g}`}
                name={goalNames[g]!}
                hint={t(`calc.hub.goals.${g}.hint`)}
                count={t("calc.hub.countLabel").replace("{n}", String(calcsForGoal(g).length))}
                icon={<Icon name={GOAL_ICON[g]} size={22} />}
                tone={GOAL_TONE[g]}
              />
            </CardGridItem>
          ))}
        </CardGrid>
      </section>
      <FeaturedCalcs basePath={basePath} />
      <h2 className="-mb-5 text-lg font-semibold text-ink">{t("calc.hub.allTitle")}</h2>
    </div>
  );
  return (
    <CalcSearch
      basePath={basePath}
      beforeList={tiles}
      collapsible
      openFirst={false}
      preview={GOAL_PREVIEW}
      showAllLabel={t("calc.hub.showAll")}
      idPrefix={GOAL_PREFIX}
      items={items}
      labels={{
        label: t("calc.index.searchLabel"),
        placeholder: t("calc.index.searchPlaceholder"),
        empty: t("calc.index.searchEmpty"),
        report: t("calc.index.searchReport"),
        reportTitle: t("calc.index.searchReportTitle"),
        reportProblem: t("calc.index.searchReportProblem"),
        count: t("calc.index.searchCount"),
        groups: goalNames,
      }}
    />
  );
}

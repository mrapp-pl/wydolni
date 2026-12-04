import { t } from "@wydolni/ui-tokens/i18n";
import { CalcSearch } from "./CalcSearch";
import { FeaturedCalcs } from "./FeaturedCalcs";
import { FavouriteCalcs } from "./FavouriteCalcs";
import { RecentCalcs } from "./RecentCalcs";
import { CALC_GOALS, GOAL_PREVIEW, goalOf } from "./goals";
import { CALCULATORS } from "./registry";

const GOAL_PREFIX = "goal-";

/**
 * Calculators hub (public and panel): search → featured tools with a computed example → favourites and
 * recently used → every tool in one list of goal disclosures with counts (the goals are listed once, never as tiles and again as groups). The full list stays in the HTML (no JS needed).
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

import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { PanelPage } from "@/components/panel/PanelPage";
import { ChipLink } from "@/components/ui/ChipLink";
import { CalcBackToGoal } from "./CalcBack";
import { FavouriteButton } from "./FavouriteCalcs";
import { RecordRecent } from "./RecentCalcs";
import { CalcWidget } from "./CalcWidget";
import { MethodLink } from "./MethodLink";
import { CALCULATORS, type CalcEntry } from "./registry";

const KNOWN_IDS = CALCULATORS.map((c) => c.id);

/** Kalkulator w panelu: powrót do celu, kalkulator i trzy sąsiednie. Opis metody jest na stronie publicznej. */
export function PanelCalc({ entry }: { entry: CalcEntry }) {
  return (
    <PanelPage title={t(`calc.calculators.${entry.id}.name`)} action={<FavouriteButton id={entry.id} known={KNOWN_IDS} labels={{ add: t("calc.hub.favouriteAdd"), remove: t("calc.hub.favouriteRemove") }} />}>
      <RecordRecent id={entry.id} known={KNOWN_IDS} />
      <CalcBackToGoal basePath="/app/kalkulatory" id={entry.id} />
      <Card className="flex flex-col gap-4">
        <CalcWidget id={entry.id} />
      </Card>
      <MethodLink slug={entry.slug} />
      <nav aria-label={t("calc.hub.neighboursLabel")} className="flex flex-col gap-2">
        <h2 className="text-sm font-semibold text-muted">{t("calc.hub.neighboursLabel")}</h2>
        <ul className="flex flex-wrap gap-2">
          {entry.related.slice(0, 3).map((id) => {
            const slug = CALCULATORS.find((c) => c.id === id)?.slug;
            return slug ? (
              <li key={id}>
                <ChipLink href={`/app/kalkulatory/${slug}`}>
                  {t(`calc.calculators.${id}.name`)}
                </ChipLink>
              </li>
            ) : null;
          })}
        </ul>
      </nav>
    </PanelPage>
  );
}

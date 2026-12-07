import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { Disclosure } from "@/components/ui/Disclosure";
import { Icon } from "@/components/ui/Icon";
import { CALC_GOALS, calcsForGoal, goalOf } from "./goals";
import { calcById, type CalcId } from "./registry";

/** Back to the goal the tool belongs to on the hub (replaces the old strip of ~80 pills). `basePath` = /kalkulatory or /app/kalkulatory. */
export function CalcBackToGoal({ basePath, id }: { basePath: string; id: CalcId }) {
  const goal = goalOf(id);
  return (
    <Link href={`${basePath}#goal-${goal}`} className="-my-1 flex min-h-11 w-fit items-center gap-1 text-sm font-medium text-muted hover:text-ink">
      <Icon name="arrowLeft" size={18} />
      {t("calc.hub.backToGoal").replace("{goal}", t(`calc.hub.goals.${goal}.name`))}
    </Link>
  );
}

/** Every calculator, grouped by goal, under one disclosure at the end of a tool page (keeps all links in the HTML; nothing on top). */
export function AllCalcsDisclosure({ basePath }: { basePath: string }) {
  return (
    <Disclosure summary={t("calc.hub.allTitle")}>
      <AllCalcsGroups basePath={basePath} />
    </Disclosure>
  );
}

/** The grouped list of every calculator without its own disclosure — for embedding in another disclosure (one "more" control per page). */
export function AllCalcsGroups({ basePath }: { basePath: string }) {
  return (
      <div className="flex flex-col gap-4">
        {CALC_GOALS.map((g) => (
          <section key={g} className="flex flex-col gap-2">
            <p className="text-sm font-semibold text-muted">{t(`calc.hub.goals.${g}.name`)}</p>
            <ul className="flex flex-wrap gap-2">
              {calcsForGoal(g).map((id) => (
                <li key={id}>
                  <Link href={`${basePath}/${calcById(id).slug}`} className="flex min-h-11 items-center rounded-pill bg-lane px-4 text-sm font-medium text-ink hover:bg-line">
                    {t(`calc.tabs.${id}`)}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
  );
}

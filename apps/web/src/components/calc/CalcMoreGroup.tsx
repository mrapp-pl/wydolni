import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { TOOLS } from "@/lib/tools";
import { Disclosure } from "@/components/ui/Disclosure";
import {
  CityPagesLinks,
  PaceTablesLinks,
  QuickStartCards,
  TempoTargetsLinks,
} from "./CalcIndex";

/** „Tabele i gotowe strony”: ostatnia grupa huba kalkulatorów, ta sama na stronie publicznej i w panelu. */
export function CalcMoreGroup() {
  return (
    <Disclosure summary={t("calc.index.tablesGroupTitle")}>
      <p className="mb-4 text-sm text-muted">
        {t("calc.index.tablesGroupLead")}
      </p>
      <div className="flex flex-col gap-6">
        <QuickStartCards />
        <TempoTargetsLinks />
        <PaceTablesLinks />
        <CityPagesLinks />
        <ul className="flex flex-col gap-1">
          {[
            {
              href: "/kalkulatory/trail",
              title: t("calc.trailHub.name"),
              lead: t("calc.trailHub.lead"),
            },
            {
              href: "/kalkulatory/wyzwanie-4-tygodnie",
              title: t("calc.couchChallenge.title"),
              lead: t("calc.couchChallenge.lead"),
            },
            {
              href: "/narzedzia",
              title: t("calc.index.toolsTitle"),
              lead: t("calc.index.toolsLead"),
            },
            ...TOOLS.map((tool) => ({
              href: `/narzedzia/${tool.slug}`,
              title: t(`calc.${tool.key}.title`),
              lead: t(`calc.${tool.key}.lead`),
            })),
          ].map((item) => (
            <li key={item.href} className="text-md text-ink">
              <Link
                href={item.href}
                className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2"
              >
                {item.title}
              </Link>
              : {item.lead}
            </li>
          ))}
        </ul>
      </div>
    </Disclosure>
  );
}

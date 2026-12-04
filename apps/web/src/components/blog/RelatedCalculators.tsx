import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { CARD_LINK, CARD_LINKED } from "@/components/ui/card-link";
import { H2_CLASS } from "@/components/ui/layout";
import { calcBySlug, type CalcEntry } from "@/components/calc/registry";

/** Slugi z frontmattera → wpisy rejestru; nieznane i powtórzone pomijamy, najwyżej 3. */
export function resolveCalculators(slugs: readonly string[] | undefined): CalcEntry[] {
  const found = (slugs ?? []).map((s) => calcBySlug(s)).filter((c): c is CalcEntry => c !== undefined);
  return [...new Map(found.map((c) => [c.id, c])).values()].slice(0, 3);
}

/** Wpis bez własnych kalkulatorów (pole `calculators`) dostaje te dwa — żeby nie kończył się ślepym zaułkiem. */
export const DEFAULT_CALCULATOR_SLUGS = ["tempo-czas-dystans", "prognoza-wyniku"] as const;

/** Blok „Co dalej” pod wpisem: kalkulatory z frontmattera (albo domyślne) i link do planu pod cel — zawsze ≥ 1 link. */
export function RelatedCalculators({ slugs }: { slugs: readonly string[] | undefined }) {
  const own = resolveCalculators(slugs);
  const calcs = own.length > 0 ? own : resolveCalculators(DEFAULT_CALCULATOR_SLUGS);
  const [first, ...others] = calcs;
  const chip = "inline-flex min-h-11 items-center rounded-pill border border-line px-4 font-semibold text-accent";
  return (
    <section aria-labelledby="co-dalej" className="flex flex-col gap-3">
      <h2 id="co-dalej" className={H2_CLASS}>
        {t("blog.post.nextTitle")}
      </h2>
      <Card as="div" className={`${CARD_LINKED} flex flex-col gap-1`}>
        <p className="text-sm font-semibold text-accent">{t("site.article.nextStep")}</p>
        <p className="text-md font-semibold text-ink">
          <Link href={`/kalkulatory/${first.slug}`} className={CARD_LINK}>
            {t(`calc.calculators.${first.id}.title`)} →
          </Link>
        </p>
      </Card>
      <ul className="flex list-none flex-wrap gap-2 p-0">
        {others.map((c) => (
          <li key={c.id}>
            <Link href={`/kalkulatory/${c.slug}`} className={chip}>
              {t(`calc.calculators.${c.id}.title`)}
            </Link>
          </li>
        ))}
        <li>
          <Link href="/plan-na-cel" className={chip}>
            {t("blog.post.nextGoalPlan")}
          </Link>
        </li>
      </ul>
    </section>
  );
}

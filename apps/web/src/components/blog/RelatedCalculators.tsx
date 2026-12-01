import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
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
  return (
    <section aria-labelledby="co-dalej" className="flex flex-col gap-1">
      <h2 id="co-dalej" className="text-md font-semibold text-ink">
        {t("blog.post.nextTitle")}
      </h2>
      <ul className="flex flex-col">
        {calcs.map((c) => (
          <li key={c.id}>
            <Link href={`/kalkulatory/${c.slug}`} className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
              {t(`calc.calculators.${c.id}.title`)}
            </Link>
          </li>
        ))}
        <li>
          <Link href="/plan-na-cel" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
            {t("blog.post.nextGoalPlan")}
          </Link>
        </li>
      </ul>
    </section>
  );
}

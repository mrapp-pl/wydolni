import { t } from "@wydolni/ui-tokens/i18n";
import { CalcSuggestLink } from "@/components/site/CalcSuggestLink";
import { NotFoundSearch } from "@/components/site/NotFoundSearch";
import { ButtonLink } from "@/components/ui/Button";

/** Treść strony 404 — wspólna dla nieznanych adresów i notFound() w stronach publicznych. */
export function NotFoundContent() {
  return (
    <section className="flex flex-col gap-4 py-4 sm:py-8">
      <p className="font-numeric text-md font-semibold text-muted">404</p>
      <h1 className="max-w-prose text-xl font-bold text-ink sm:text-xxl">{t("site.notFound.title")}</h1>
      <p className="max-w-prose text-lg text-muted">{t("site.notFound.lead")}</p>
      <NotFoundSearch />
      <div className="flex flex-wrap gap-3 pt-2">
        <ButtonLink href="/">{t("site.notFound.home")}</ButtonLink>
        <ButtonLink href="/kalkulatory" variant="secondary">
          {t("site.sections.calculators.title")}
        </ButtonLink>
        <ButtonLink href="/plany" variant="secondary">
          {t("site.notFound.plans")}
        </ButtonLink>
        <ButtonLink href="/katalog" variant="secondary">
          {t("site.sections.catalog.title")}
        </ButtonLink>
        <ButtonLink href="/blog" variant="secondary">
          {t("site.sections.blog.title")}
        </ButtonLink>
        <ButtonLink href="/tempo" variant="secondary">
          {t("nav.pace")}
        </ButtonLink>
      </div>
      <CalcSuggestLink />
    </section>
  );
}

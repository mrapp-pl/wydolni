import { t } from "@wydolni/ui-tokens/i18n";
import { CalcSuggestLink } from "@/components/site/CalcSuggestLink";
import { NotFoundSearch } from "@/components/site/NotFoundSearch";
import { ButtonLink } from "@/components/ui/Button";
import { TrackLanes } from "@/components/ui/TrackLanes";
import { H1_CLASS } from "@/components/ui/layout";

const SEE_ALSO: readonly { href: string; label: () => string }[] = [
  { href: "/kalkulatory", label: () => t("site.sections.calculators.title") },
  { href: "/plany", label: () => t("site.notFound.plans") },
  { href: "/katalog", label: () => t("site.sections.catalog.title") },
  { href: "/blog", label: () => t("site.sections.blog.title") },
  { href: "/tempo", label: () => t("nav.pace") },
];

/** Treść strony 404 — wspólna dla nieznanych adresów i notFound() w stronach publicznych. */
export function NotFoundContent() {
  return (
    <section className="flex flex-col gap-4 py-4 sm:py-8">
      <div className="relative isolate overflow-hidden">
        <TrackLanes lanes={6} className="absolute inset-0 -z-10 h-full w-full print:hidden" />
        <p aria-hidden="true" className="font-numeric text-[4.5rem] leading-none font-bold text-ink sm:text-[7rem]">
          404
        </p>
        <span aria-hidden="true" className="mt-2 block h-1 w-16 rounded-pill bg-accent" />
      </div>
      <h1 className={H1_CLASS}>{t("site.notFound.title")}</h1>
      <p className="max-w-prose text-md text-muted">{t("site.notFound.lead")}</p>
      <NotFoundSearch />
      <div className="flex flex-wrap gap-3 pt-2">
        <ButtonLink href="/">{t("site.notFound.home")}</ButtonLink>
      </div>
      <nav aria-label={t("site.notFound.seeAlso")} className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
        <span className="font-medium text-ink">{t("site.notFound.seeAlso")}:</span>
        {SEE_ALSO.map((l) => (
          <a key={l.href} href={l.href} className="inline-flex min-h-8 items-center hover:text-ink hover:underline pointer-coarse:min-h-11">
            {l.label()}
          </a>
        ))}
      </nav>
      <CalcSuggestLink />
    </section>
  );
}

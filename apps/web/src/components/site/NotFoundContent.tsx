import { t } from "@wydolni/ui-tokens/i18n";
import { CalcSuggestLink } from "@/components/site/CalcSuggestLink";
import { NotFoundSearch } from "@/components/site/NotFoundSearch";
import { ButtonLink } from "@/components/ui/Button";
import { StatePage } from "@/components/ui/StatePage";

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
    <StatePage mark="404" title={t("site.notFound.title")} lead={t("site.notFound.lead")} actions={<ButtonLink href="/">{t("site.notFound.home")}</ButtonLink>}>
      <NotFoundSearch />
      <nav aria-label={t("site.notFound.seeAlso")} className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
        <span className="font-medium text-ink">{t("site.notFound.seeAlso")}:</span>
        {SEE_ALSO.map((l) => (
          <a key={l.href} href={l.href} className="inline-flex min-h-8 items-center hover:text-ink hover:underline pointer-coarse:min-h-11">
            {l.label()}
          </a>
        ))}
      </nav>
      <CalcSuggestLink />
    </StatePage>
  );
}

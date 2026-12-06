import type { Metadata } from "next";
import { OG_IMAGE } from "@/components/calc/seo";
import Link from "next/link";
import type { LegalDocumentId } from "@wydolni/core/legal-documents";
import { t } from "@wydolni/ui-tokens/i18n";
import { prose } from "@/components/blog/PostBody";

import { Icon } from "@/components/ui/Icon";
import { siteUrl } from "@/lib/blog";
import { loadLegalDocument } from "@/lib/legal";
import { formatLegalDate, legalLeadKey, legalNav, legalTitleKey } from "@/lib/legal-links";
import { H1_CLASS } from "@/components/ui/layout";
import { CARD_SURFACE } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";

// Tabele Dokumentów (zgody, retencja, cookies) przewijają się w swoim pudełku; luki szkicu wyróżnione.
const legalProse = [
  prose,
  "[&_h2]:scroll-mt-6 [&_code]:text-sm",
  // Wzory pism (Załączniki) jako bloki kodu: zawijane, żeby nie rozpychały strony na telefonie.
  "[&_pre]:mt-3 [&_pre]:whitespace-pre-wrap [&_pre]:rounded-control [&_pre]:border [&_pre]:border-line [&_pre]:bg-zebra [&_pre]:p-4 [&_pre]:[overflow-wrap:anywhere]",
  "[&_.legal-table]:mt-3 [&_.legal-table]:overflow-x-auto [&_.legal-table]:rounded-control [&_.legal-table]:border [&_.legal-table]:border-line",
  "[&_table]:w-full [&_table]:min-w-[36rem] [&_table]:border-collapse [&_table]:text-sm",
  "[&_th]:bg-zebra [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:align-bottom [&_th]:font-semibold",
  "[&_td]:border-t [&_td]:border-line [&_td]:px-3 [&_td]:py-2 [&_td]:align-top",
  "[&_mark]:rounded-sm [&_mark]:bg-warn-soft [&_mark]:px-1 [&_mark]:text-ink",
].join(" ");

/** `metadata` strony Dokumentu. Wersja robocza: poza wyszukiwarkami (noindex), dopóki Dokumenty nie są finalne. */
export function legalMetadata(id: LegalDocumentId): Metadata {
  const { doc, draft } = loadLegalDocument(id);
  const title = t(legalTitleKey(id));
  const url = `${siteUrl()}${doc.path}`;
  return {
    title,
    description: t(legalLeadKey(id)),
    alternates: { canonical: url },
    openGraph: { type: "article", title, description: t(legalLeadKey(id)), url, locale: "pl_PL", images: [OG_IMAGE] },
    robots: draft ? { index: false, follow: true } : { index: true, follow: true },
  };
}

export function Toc({ items }: { items: { id: string; text: string }[] }) {
  return (
    <ol className="flex flex-col gap-1 text-sm">
      {items.map((item) => (
        <li key={item.id}>
          <a href={`#${item.id}`} className="inline-flex min-h-9 pointer-coarse:min-h-11 items-center text-muted hover:text-ink">
            {item.text}
          </a>
        </li>
      ))}
    </ol>
  );
}

/** Strona publiczna Dokumentu: nagłówek z wersją i datą, baner wersji roboczej, spis treści, treść z docs/legal. */
export function LegalDocumentPage({ id }: { id: LegalDocumentId }) {
  const { doc, html, toc, draft } = loadLegalDocument(id);
  const version = t(draft ? "legal.page.versionDraft" : "legal.page.version", { version: doc.version });
  return (
    <article className="flex flex-col gap-4" id="top">
      <header className="flex flex-col gap-2">
        <h1 className={H1_CLASS}>{t(legalTitleKey(id))}</h1>
        <p className="text-sm text-muted">
          {version} {t("legal.page.dated", { date: formatLegalDate(doc.date) })} ·{" "}
          {doc.effectiveFrom ? t("legal.page.effective", { date: formatLegalDate(doc.effectiveFrom) }) : t("legal.page.notEffective")}
        </p>
      </header>

      {draft ? (
        <Notice tone="warn" title={t("legal.page.draftTitle")}>
          <p className="text-sm">{t("legal.page.draftBody")}</p>
        </Notice>
      ) : null}

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] lg:items-start lg:gap-10">
        <details className={`${CARD_SURFACE} group px-4 py-2 lg:hidden`}>
          <summary className="flex min-h-10 pointer-coarse:min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-md font-semibold text-ink">
            {t("legal.page.toc")}
            <Icon name="chevronRight" size={18} className="shrink-0 text-muted transition-transform group-open:rotate-90" />
          </summary>
          <div className="pb-2">
            <Toc items={toc} />
          </div>
        </details>
        <nav aria-label={t("legal.page.toc")} className="sticky top-6 hidden max-h-[calc(100dvh-3rem)] overflow-y-auto lg:block">
          <p className="mb-2 text-sm font-semibold text-ink">{t("legal.page.toc")}</p>
          <Toc items={toc} />
        </nav>
        <div className={`max-w-prose ${legalProse}`} dangerouslySetInnerHTML={{ __html: html }} />
      </div>

      <footer className="flex flex-col gap-4 border-t border-line pt-6">
        <p className="text-sm text-muted [overflow-wrap:anywhere]">{t("legal.page.hash", { hash: doc.sha256 })}</p>
        <nav aria-labelledby="legal-other">
          <h2 id="legal-other" className="text-md font-semibold text-ink">
            {t("legal.page.other")}
          </h2>
          <ul className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
            {legalNav
              .filter((item) => item.id !== id)
              .map((item) => (
                <li key={item.href}>
                  <Link href={item.href} className="inline-flex min-h-10 pointer-coarse:min-h-11 items-center text-md text-accent underline underline-offset-2">
                    {t(item.label)}
                  </Link>
                </li>
              ))}
          </ul>
        </nav>
        <a href="#top" className="inline-flex min-h-10 pointer-coarse:min-h-11 items-center self-start text-sm font-medium text-muted hover:text-ink">
          {t("legal.page.backToTop")}
        </a>
      </footer>
    </article>
  );
}

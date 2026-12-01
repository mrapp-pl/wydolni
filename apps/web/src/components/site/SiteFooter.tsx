import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { FeedbackLinks } from "./FeedbackLinks";
import { legalNav } from "@/lib/legal-links";
import { footerMoreNav, siteNav } from "@/lib/navigation";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line">
      <div className="mx-auto flex max-w-content flex-col gap-4 px-4 py-8 sm:px-6">
        <nav aria-label={t("nav.footerMenu")}>
          <ul className="flex flex-wrap gap-x-6 gap-y-0">
            {[...siteNav, ...footerMoreNav].map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="inline-flex min-h-11 items-center text-sm font-medium text-muted hover:text-ink">
                  {t(item.label)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label={t("legal.page.nav")}>
          <ul className="flex flex-wrap gap-x-6 gap-y-0">
            {legalNav.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="inline-flex min-h-11 items-center text-sm text-muted hover:text-ink">
                  {t(item.label)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <p>
          <Link href="/zmiany" className="inline-flex min-h-11 items-center text-sm text-muted underline hover:text-ink">
            {t("changes.footerLink")}
          </Link>
          <Link href="/pomoz" className="ml-6 inline-flex min-h-11 items-center text-sm text-muted underline hover:text-ink">
            {t("help.footerLink")}
          </Link>
          <Link href="/dla-klubow" className="ml-6 inline-flex min-h-11 items-center text-sm text-muted underline hover:text-ink">
            {t("clubs.name")}
          </Link>
          <a href="/blog/rss.xml" className="ml-6 inline-flex min-h-11 items-center text-sm text-muted underline hover:text-ink">
            {t("blog.list.rss")}
          </a>
        </p>
        <FeedbackLinks />
        <p>
          <Link href="/roadmapa" className="inline-flex min-h-11 items-center text-sm text-muted underline hover:text-ink">
            {t("roadmap.footerLink")}
          </Link>
        </p>
        <p className="max-w-prose text-sm text-muted">{t("site.footer.note")}</p>
        <p className="text-sm text-muted">
          {t("site.footer.copyright")} · {t("site.footer.owner")}
        </p>
      </div>
    </footer>
  );
}

import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { FeedbackLinks } from "./FeedbackLinks";
import { legalNav } from "@/lib/legal-links";
import { footerMoreNav, siteNav } from "@/lib/navigation";

const EXTRA_LINK = "inline-flex min-h-11 items-center text-sm text-muted underline hover:text-ink";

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
        <ul className="flex flex-wrap gap-x-6 gap-y-0">
          <li>
            <Link href="/zmiany" className={EXTRA_LINK}>{t("changes.footerLink")}</Link>
          </li>
          <li>
            <Link href="/pomoz" className={EXTRA_LINK}>{t("help.footerLink")}</Link>
          </li>
          <li>
            <Link href="/dla-klubow" className={EXTRA_LINK}>{t("clubs.name")}</Link>
          </li>
          <li>
            <a href="/blog/rss.xml" className={EXTRA_LINK}>{t("blog.list.rss")}</a>
          </li>
          <li>
            <Link href="/roadmapa" className={EXTRA_LINK}>{t("roadmap.footerLink")}</Link>
          </li>
        </ul>
        <FeedbackLinks />
        <p className="max-w-prose text-sm text-muted">{t("site.footer.note")}</p>
        <p className="text-sm text-muted">
          {t("site.footer.copyright")} · {t("site.footer.owner")}
        </p>
      </div>
    </footer>
  );
}

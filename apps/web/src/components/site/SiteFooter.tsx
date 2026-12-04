import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { ContentFixLink } from "./ContentFixLink";
import { FeedbackLinks } from "./FeedbackLinks";
import { FooterGroup } from "./FooterGroup";
import { ThemeSwitch, type ThemeSwitchLabels } from "./ThemeSwitch";
import { CookieSettingsButton } from "@/components/legal/CookieSettingsButton";
import { analyticsEnabled } from "@/lib/analytics-consent";
import { legalNav } from "@/lib/legal-links";
import { footerAboutNav, footerMoreNav, siteNav } from "@/lib/navigation";

const linkClass = "inline-flex min-h-11 wide:min-h-8 wide:pointer-coarse:min-h-11 items-center text-sm text-muted hover:text-ink hover:underline";

/** Stopka v2 (ux-kierunek §6): trzy kolumny (na telefonie zwijane), jeden styl linków, jedna linia o zgłoszeniach. */
export function themeSwitchLabels(): ThemeSwitchLabels {
  return {
    title: t("settings.theme.title"),
    group: t("settings.theme.label"),
    system: t("settings.theme.system"),
    light: t("settings.theme.light"),
    dark: t("settings.theme.dark"),
  };
}

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line">
      <div className="mx-auto flex max-w-content flex-col gap-2 px-4 pb-4 pt-2 sm:px-6 wide:gap-6 wide:py-8">
        <div className="grid gap-0 wide:grid-cols-[2fr_1fr_1fr] wide:gap-8">
          <FooterGroup title={t("nav.footerDiscover")}>
            <nav aria-label={t("nav.footerMenu")}>
              <ul className="grid grid-cols-2 gap-x-4">
                {[...siteNav, ...footerMoreNav].map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className={linkClass}>
                      {t(item.label)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </FooterGroup>
          <FooterGroup title={t("nav.footerAbout")}>
            <ul className="grid grid-cols-2 gap-x-4 wide:grid-cols-1">
              {footerAboutNav.map((item) => (
                <li key={item.href}>
                  {item.plain ? (
                    <a href={item.href} className={linkClass}>
                      {t(item.label)}
                    </a>
                  ) : (
                    <Link href={item.href} className={linkClass}>
                      {t(item.label)}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </FooterGroup>
          <FooterGroup title={t("nav.footerLegal")}>
            <nav aria-label={t("legal.page.nav")}>
              <ul className="grid grid-cols-2 gap-x-4 wide:grid-cols-1">
                {legalNav.map((item) => (
                  <li key={item.href}>
                    <Link href={item.href} className={linkClass}>
                      {t(item.label)}
                    </Link>
                  </li>
                ))}
                {/* Zmiana albo wycofanie zgody na statystyki — tylko gdy GA jest skonfigurowane (inaczej nie ma czego ustawiać). */}
                {analyticsEnabled() ? (
                  <li>
                    <CookieSettingsButton label={t("legal.cookieBanner.settings")} className={`${linkClass} cursor-pointer text-left`} />
                  </li>
                ) : null}
              </ul>
            </nav>
          </FooterGroup>
          <div className="wide:col-span-3">
            <FooterGroup title={t("site.feedback.title")}>
              <FeedbackLinks hideTitle />
            </FooterGroup>
          </div>
        </div>
        <ContentFixLink label={t("site.feedback.fixText")} reportLabel={t("site.feedback.reportPage")} newTab={t("site.feedback.newTab")} editLabel={t("site.feedback.editOnGithub")} />
        <ThemeSwitch labels={themeSwitchLabels()} />
        <div className="flex flex-col gap-1 wide:gap-2">
          <p className="max-w-prose text-sm text-muted">{t("site.footer.note")}</p>
          <p className="text-sm text-muted">
            {t("site.footer.copyright")} · {t("site.footer.owner")}
          </p>
        </div>
      </div>
    </footer>
  );
}

import { t } from "@wydolni/ui-tokens/i18n";
import { footerAboutNav, footerMoreNav, siteNav } from "@/lib/navigation";
import { BottomNav } from "./BottomNav";
import { themeSwitchLabels } from "./SiteFooter";
import { ThemeSwitch } from "./ThemeSwitch";

/** Cztery pierwsze huby na pasku; reszta (Starty, Słownik, Tempo, … , konto, mapa rozwoju, pomoc) w arkuszu „Więcej”. */
const TAB_COUNT = 4;
const SHEET_ABOUT = new Set(["/roadmapa", "/pomoz"]);

export function SiteBottomNav() {
  const discover = t("nav.footerDiscover");
  const about = t("nav.footerAbout");
  return (
    <BottomNav
      label={t("nav.bottomMenu")}
      moreLabel={t("nav.more")}
      sheetTitle={t("nav.moreOnSite")}
      tabs={siteNav.slice(0, TAB_COUNT).map((item) => ({ href: item.href, label: t(item.label), icon: item.icon }))}
      sheetFooter={<ThemeSwitch labels={themeSwitchLabels()} />}
      sheet={[
        ...siteNav.slice(TAB_COUNT).map((item) => ({ href: item.href, label: t(item.label), group: discover })),
        ...footerMoreNav.map((item) => ({ href: item.href, label: t(item.label), group: discover })),
        ...footerAboutNav.filter((item) => SHEET_ABOUT.has(item.href)).map((item) => ({ href: item.href, label: t(item.label), group: about })),
        { href: "/logowanie", label: t("auth.login.submit"), account: true },
        { href: "/app", label: t("nav.openApp"), account: true },
      ]}
    />
  );
}

import { t } from "@wydolni/ui-tokens/i18n";
import { footerAboutNav, footerMoreNav, siteNav } from "@/lib/navigation";
import { BottomNav } from "./BottomNav";

/** Cztery pierwsze huby na pasku; reszta (Starty, Słownik, Tempo, … , konto, mapa rozwoju, pomoc) w arkuszu „Więcej”. */
const TAB_COUNT = 4;
const SHEET_ABOUT = new Set(["/roadmapa", "/pomoz"]);

export function SiteBottomNav() {
  return (
    <BottomNav
      label={t("nav.bottomMenu")}
      moreLabel={t("nav.more")}
      tabs={siteNav.slice(0, TAB_COUNT).map((item) => ({ href: item.href, label: t(item.label), icon: item.icon }))}
      sheet={[
        ...siteNav.slice(TAB_COUNT).map((item) => ({ href: item.href, label: t(item.label) })),
        ...footerMoreNav.map((item) => ({ href: item.href, label: t(item.label), secondary: true })),
        { href: "/logowanie", label: t("auth.login.submit") },
        { href: "/app", label: t("nav.openApp") },
        ...footerAboutNav.filter((item) => SHEET_ABOUT.has(item.href)).map((item) => ({ href: item.href, label: t(item.label), secondary: true })),
      ]}
    />
  );
}

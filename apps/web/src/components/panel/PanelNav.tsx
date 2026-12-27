"use client";

import Link from "next/link";
import { TAB_PRESSED } from "@/components/ui/card-link";
import { usePathname } from "next/navigation";
import { t } from "@wydolni/ui-tokens/i18n";
import { CARD_SURFACE } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { isActive, moreGroups, moreTab, navDescription, panelNav, type NavItem } from "@/lib/navigation";
import { useAiStatus } from "@/lib/ai-status";
import { useCoachesAnyone, useProgramFromCoach } from "@/lib/coaching";
import { useModules } from "@/lib/modules";
import { useUserType } from "@/lib/user-type";
import { WhatsNewSidebarLinks } from "./WhatsNewLinks";

// Menu czyta usePathname(), które przy adresie spoza generateStaticParams (np. /app/dziennik/<id>) czeka na żądanie.
// Dlatego layout owija je w <Suspense> z wersją `…Static` jako fallbackiem: ta sama struktura, bez aktywnej pozycji,
// więc powłoka strony ma menu od razu, a podświetlenie dochodzi po strumieniu (bez przesunięcia układu).
// Pozycje zależą od trybu z profilu (useUserType): przy pierwszym wejściu „oba”, potem ostatnio znany tryb.
// Asystent i podopieczni dochodzą tylko wtedy, gdy serwer potwierdzi, że to właściciel (useAiStatus).

function usePanelNav() {
  return panelNav(useUserType(), { assistant: useAiStatus().status.visible, modules: useModules(), athletes: useCoachesAnyone(), strength: useProgramFromCoach() });
}

function SidebarLink({ item, active }: { item: NavItem; active: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={[
        "flex min-h-9 items-center gap-2.5 rounded-control px-2.5 text-sm pointer-coarse:min-h-11",
        active ? "bg-accent-soft font-semibold text-accent" : "font-medium text-muted hover:bg-lane hover:text-ink",
      ].join(" ")}
    >
      <Icon name={item.icon} size={18} />
      {t(item.label)}
    </Link>
  );
}

/** Boczne menu (szeroki ekran): wszystkie moduły trybu w grupach. `pathname` null = bez aktywnej pozycji. */
function Sidebar({ pathname }: { pathname: string | null }) {
  const { groups } = usePanelNav();
  const active = (href: string) => pathname !== null && isActive(pathname, href);
  return (
    <nav aria-label={t("nav.panelMenu")} className="flex flex-col gap-4">
      {groups.map((group, i) => (
        <div key={group.label ?? i} className="flex flex-col gap-0.5">
          {group.label ? <p className="px-2.5 pb-1 text-xs font-semibold tracking-wide text-muted uppercase">{t(group.label)}</p> : null}
          {group.items.map((item) => (
            <SidebarLink key={item.href} item={item} active={active(item.href)} />
          ))}
        </div>
      ))}
      <WhatsNewSidebarLinks />
    </nav>
  );
}

/** Dolne zakładki (wąski ekran): Dziś, Kalendarz, Jedzenie, Dziennik + „Więcej”. `pathname` null = bez aktywnej pozycji. */
function TabBar({ pathname }: { pathname: string | null }) {
  const nav = usePanelNav();
  const active = (href: string) => pathname !== null && isActive(pathname, href);
  const moreActive = active(moreTab.href) || nav.more.some((item) => active(item.href));
  const tabs = [...nav.tabs.map((item) => ({ item, active: active(item.href) })), { item: moreTab, active: moreActive }];
  return (
    <nav
      aria-label={t("nav.panelMenu")}
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] wide:hidden"
    >
      <ul className="grid" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {tabs.map(({ item, active }) => (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={[
                "flex min-h-14 min-w-0 flex-col items-center justify-center gap-0.5 px-0.5 text-[0.75rem] min-[360px]:text-[0.8125rem]",
                TAB_PRESSED,
                active ? "font-semibold text-accent" : "font-medium text-muted",
              ].join(" ")}
            >
              <Icon name={item.icon} size={22} />
              {t(item.label)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function PanelSidebar() {
  return <Sidebar pathname={usePathname()} />;
}

/** Fallback dla <Suspense>: boczne menu bez aktywnej pozycji. */
export function PanelSidebarStatic() {
  return <Sidebar pathname={null} />;
}

export function PanelTabBar() {
  return <TabBar pathname={usePathname()} />;
}

/** Fallback dla <Suspense>: dolne zakładki bez aktywnej pozycji. */
export function PanelTabBarStatic() {
  return <TabBar pathname={null} />;
}

/** Lista „Więcej” (wąski ekran): grupy jak w menu bocznym, z opisem pozycji; aktywna pozycja ma aria-current. */
export function MoreList() {
  const nav = usePanelNav();
  const pathname = usePathname();
  return (
    <div className="flex flex-col gap-5">
      {moreGroups(nav).map((group, i) => (
        <section key={group.label ?? i} aria-label={group.label ? t(group.label) : undefined} className="flex flex-col gap-2">
          {group.label ? <h2 className="px-1 text-xs font-semibold tracking-wide text-muted uppercase">{t(group.label)}</h2> : null}
          <ul className={`${CARD_SURFACE} overflow-hidden`}>
            {group.items.map((item) => {
              const description = navDescription[item.href];
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href} className="border-t border-line first:border-t-0">
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-12 items-center gap-3 px-4 py-2 text-ink hover:bg-zebra ${TAB_PRESSED}`}
                  >
                    <Icon name={item.icon} size={20} className="text-muted" />
                    <span className="flex flex-1 flex-col">
                      <span className={active ? "text-md font-semibold text-accent" : "text-md font-medium"}>{t(item.label)}</span>
                      {description ? <span className="text-sm text-muted">{t(description)}</span> : null}
                    </span>
                    <Icon name="chevronRight" size={18} className="text-muted" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

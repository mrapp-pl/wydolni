import { isModuleOn, type AppModule } from "@wydolni/core/app-modules";
import type { UserType } from "@wydolni/data/profile";
import type { MessageKey } from "@wydolni/ui-tokens/i18n";
import type { IconName } from "@/components/ui/Icon";

export type NavItem = { href: string; label: MessageKey; icon: IconName };
export type NavGroup = { label: MessageKey | null; items: NavItem[] };

/** Strona publiczna (nagłówek): pięć hubów w kolejności „ucz się → licz → planuj → startuj” (ux-kierunek §6, max 6). */
export const siteNav: NavItem[] = [
  { href: "/poradniki", label: "nav.guides", icon: "blog" },
  { href: "/kalkulatory", label: "nav.calculators", icon: "calculators" },
  { href: "/plany", label: "nav.plansShort", icon: "plan" },
  { href: "/narzedzia", label: "nav.tools", icon: "tools" },
  { href: "/starty", label: "nav.races", icon: "races" },
];

/** Strony, które zeszły z górnego poziomu menu, ale zostają dostępne: sekcja „Odkrywaj” w stopce i menu na telefonie. */
export const footerMoreNav: NavItem[] = [
  { href: "/slownik", label: "nav.glossary", icon: "catalog" },
  { href: "/tempo", label: "nav.pace", icon: "clock" },
  { href: "/katalog", label: "nav.catalog", icon: "catalog" },
  { href: "/blog", label: "nav.blog", icon: "blog" },
  { href: "/plan-na-cel", label: "nav.goalPlan", icon: "goals" },
  { href: "/tabela-przeliczen-wynikow", label: "nav.resultsTable", icon: "calculators" },
  { href: "/postanowienie", label: "nav.resolution", icon: "goals" },
];

/** Kolumna „O Wydolni” w stopce. RSS to plik, nie strona Next.js, więc dostaje zwykły <a> (`plain`). */
export const footerAboutNav: { href: string; label: MessageKey; plain?: boolean }[] = [
  { href: "/zmiany", label: "changes.footerLink" },
  { href: "/roadmapa", label: "roadmap.footerLink" },
  { href: "/dla-klubow", label: "clubs.name" },
  { href: "/odznaka", label: "nav.badge" },
  { href: "/blog/rss.xml", label: "blog.list.rss", plain: true },
  { href: "/pomoz", label: "help.footerLink" },
];

/** Kalendarz dnia (ux-kierunek §4, slot 2) mieszka pod `/app/zywienie/kalendarz` — adres bez zmian. */
const CALENDAR_HREF = "/app/zywienie/kalendarz";
const dashboard: NavItem = { href: "/app", label: "nav.dashboard", icon: "dashboard" };
const plan: NavItem = { href: "/app/plan", label: "nav.plan", icon: "plan" };
const activities: NavItem = { href: "/app/dziennik", label: "nav.journal", icon: "run" };
const races: NavItem = { href: "/app/starty", label: "nav.races", icon: "races" };
const shoes: NavItem = { href: "/app/buty", label: "nav.shoes", icon: "shoes" };
const nutrition: NavItem = { href: "/app/zywienie", label: "nav.nutrition", icon: "nutrition" };
const calendar: NavItem = { href: CALENDAR_HREF, label: "nav.calendar", icon: "calendar" };
const goals: NavItem = { href: "/app/cele", label: "nav.goals", icon: "goals" };
const trends: NavItem = { href: "/app/trendy", label: "nav.trends", icon: "trends" };
const calculators: NavItem = { href: "/app/kalkulatory", label: "nav.calculators", icon: "calculators" };
const profile: NavItem = { href: "/app/profil", label: "nav.profile", icon: "profile" };
const connections: NavItem = { href: "/app/polaczenia", label: "nav.connections", icon: "watch" };
const settings: NavItem = { href: "/app/ustawienia", label: "nav.settings", icon: "settings" };
const assistant: NavItem = { href: "/app/asystent", label: "nav.assistant", icon: "assistant" };
const coach: NavItem = { href: "/app/trener", label: "nav.coach", icon: "coach" };
/** Real coaching (any account with the coach module or an active link as coach) — not the owner-only AI cards. */
export const ATHLETES_HREF = "/app/trener/podopieczni";
const athletes: NavItem = { href: ATHLETES_HREF, label: "nav.athletes", icon: "coach" };
const strength: NavItem = { href: "/app/silownia", label: "nav.strength", icon: "strength" };

export const moreTab: NavItem = { href: "/app/wiecej", label: "nav.more", icon: "more" };

export interface PanelNavigation {
  /** Dolny pasek na telefonie: Dziś · Kalendarz · Jedzenie · Dziennik + „Więcej” — ten sam co w aplikacji (ux-kierunek §4, decyzje 69, 77). */
  tabs: NavItem[];
  /** Zawartość „Więcej” (wszystko poza paskiem). */
  more: NavItem[];
  /** Boczne menu na szerokim ekranie: te same pozycje w grupach. */
  groups: NavGroup[];
}

/**
 * Menu panelu zależy od trybu z profilu (decyzja właściciela 2026-11-09): plan, starty i buty widzi tylko
 * ktoś, kto biega; „lifestyle” ma na pierwszym planie jedzenie i cele. Pulpit jest zawsze pierwszy; dolny pasek jest wspólny dla wszystkich trybów i dla aplikacji mobilnej (ux-kierunek §4, decyzja 69).
 * Adresy ukrytych modułów nadal działają (np. zakładka w przeglądarce) — menu ich tylko nie pokazuje.
 */
export function panelNav(
  type: UserType,
  options: { assistant?: boolean; modules?: readonly AppModule[] | null; athletes?: boolean; strength?: boolean } = {},
): PanelNavigation {
  // Po jawnym wyborze modułów to on rządzi menu (zamiast trybu konta); bez wyboru nic się nie zmienia.
  // Siłownia jest tylko do jawnego włączenia w modułach (decyzja 004) — bez wyboru jej nie ma.
  // Wyjątek: plan siłowy od trenera (`strength`) — bez wejścia w menu podopieczny nigdy by go nie zobaczył.
  const chosen = options.modules && options.strength && !options.modules.includes("strength") ? [...options.modules, "strength" as const] : options.modules;
  const base = chosen ? filterByModules(baseNav("both"), chosen) : hideHrefs(baseNav(type), new Set(options.strength ? [] : [strength.href]));
  // Asystent i karty AI: tylko dla właściciela (serwer mówi, czy je pokazać). Podopieczni (prawdziwe prowadzenie):
  // każdy z modułem „Prowadzę podopiecznych” albo z aktywnym linkiem jako trener. Na telefonie w „Więcej”.
  const showAthletes = Boolean(options.athletes) || isModuleOn(options.modules, "coach");
  const items = [...(options.assistant ? [assistant, coach] : []), ...(showAthletes ? [athletes] : [])];
  if (items.length === 0) return base;
  const [first, ...rest] = base.groups;
  return {
    tabs: base.tabs,
    more: [...items, ...base.more],
    groups: [...(first ? [first] : []), { label: "nav.groupCoach", items }, ...rest],
  };
}

/** Moduły wyłączone znikają z menu; adresy nadal działają i żadne dane nie są kasowane. */
const MODULE_HREFS: Partial<Record<AppModule, string[]>> = {
  running: [plan.href, races.href, shoes.href],
  nutrition: [nutrition.href],
  strength: [strength.href],
};

export function filterByModules(nav: PanelNavigation, modules: readonly AppModule[]): PanelNavigation {
  const hidden = new Set<string>();
  for (const [module, hrefs] of Object.entries(MODULE_HREFS) as [AppModule, string[]][]) {
    if (!modules.includes(module)) for (const href of hrefs) hidden.add(href);
  }
  return hideHrefs(nav, hidden);
}

function hideHrefs(nav: PanelNavigation, hidden: ReadonlySet<string>): PanelNavigation {
  const keep = (item: NavItem) => !hidden.has(item.href);
  return {
    tabs: nav.tabs.filter(keep),
    more: nav.more.filter(keep),
    groups: nav.groups.map((g) => ({ ...g, items: g.items.filter(keep) })).filter((g) => g.items.length > 0),
  };
}

function baseNav(type: UserType): PanelNavigation {
  // Decyzja 101: po zakładce Kalendarz na telefonie (#1537) Kalendarz stoi w menu webowym zaraz pod „Dziś”.
  const tools: NavGroup = { label: "nav.groupTools", items: [calculators, profile, connections, settings] };
  if (type === "lifestyle") {
    return {
      tabs: [dashboard, calendar, nutrition, activities],
      more: [strength, goals, trends, calculators, profile, connections, settings],
      groups: [
        { label: null, items: [dashboard, calendar] },
        { label: "nav.groupHealth", items: [nutrition, goals, trends] },
        { label: "nav.groupMove", items: [activities, strength] },
        tools,
      ],
    };
  }
  const training: NavGroup = { label: "nav.groupTraining", items: [plan, activities, strength, races, shoes] };
  if (type === "runner") {
    return {
      // Decyzja 117: Kalendarz zajął miejsce Planu na pasku; Plan jest na początku „Więcej” i pod kartą treningu na „Dziś”.
      tabs: [dashboard, calendar, nutrition, activities],
      more: [plan, strength, goals, races, shoes, trends, calculators, profile, connections, settings],
      groups: [{ label: null, items: [dashboard, calendar] }, training, { label: "nav.groupHealth", items: [nutrition, goals, trends] }, tools],
    };
  }
  return {
    tabs: [dashboard, calendar, nutrition, activities],
    more: [plan, strength, goals, races, trends, shoes, calculators, profile, connections, settings],
    groups: [{ label: null, items: [dashboard, calendar] }, training, { label: "nav.groupHealth", items: [nutrition, goals, trends] }, tools],
  };
}

export const isActive = (pathname: string, href: string) => {
  if (href === "/app") return pathname === "/app";
  // Kalendarz leży pod adresem Jedzenia, ale to osobny cel menu: nie zapalaj obu naraz.
  if (href === "/app/zywienie" && isActive(pathname, CALENDAR_HREF)) return false;
  // Karty AI (/app/trener) i Podopieczni (/app/trener/podopieczni) to osobne pozycje: nie zapalaj obu naraz.
  if (href === "/app/trener" && isActive(pathname, ATHLETES_HREF)) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
};

/** Czy na tej ścieżce pokazać link „← Więcej”: tylko gdy ścieżka jest w „Więcej” (a nie np. dolną zakładką). */
export const showsBackToMore = (pathname: string, more: NavItem[]) => more.some((item) => isActive(pathname, item.href));

/** Jednolinijkowy opis pozycji panelu (ekran „Więcej”) — klucze w `nav.desc`. */
export const navDescription: Record<string, MessageKey> = {
  "/app/plan": "nav.desc.plan",
  "/app/dziennik": "nav.desc.journal",
  "/app/starty": "nav.desc.races",
  "/app/buty": "nav.desc.shoes",
  "/app/zywienie": "nav.desc.nutrition",
  [CALENDAR_HREF]: "nav.desc.calendar",
  "/app/cele": "nav.desc.goals",
  "/app/trendy": "nav.desc.trends",
  "/app/kalkulatory": "nav.desc.calculators",
  "/app/profil": "nav.desc.profile",
  "/app/polaczenia": "nav.desc.connections",
  "/app/ustawienia": "nav.desc.settings",
  "/app/asystent": "nav.desc.assistant",
  "/app/trener": "nav.desc.coach",
  [ATHLETES_HREF]: "nav.desc.athletes",
};

/**
 * Ekran „Więcej” na telefonie: te same grupy co menu boczne, ale bez pozycji z dolnego paska (i bez pulpitu).
 * Puste grupy znikają; kolejność grup (a więc „Narzędzia i konto” na końcu) jak w menu bocznym.
 */
export function moreGroups(nav: PanelNavigation): NavGroup[] {
  const onTabs = new Set(nav.tabs.map((i) => i.href));
  return nav.groups
    .map((g) => ({ ...g, items: g.items.filter((i) => !onTabs.has(i.href)) }))
    .filter((g) => g.items.length > 0);
}

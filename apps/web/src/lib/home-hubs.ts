import type { MessageKey } from "@wydolni/ui-tokens/i18n";
import type { IconName } from "@/components/ui/Icon";

type HomeCard = { href: string; title: MessageKey; lead: MessageKey };

/** The five public hubs shown on the home page (same order as the main menu). */
export const HOME_HUBS: (HomeCard & { icon: IconName })[] = [
  { href: "/poradniki", title: "site.hubs.guides.title", lead: "site.hubs.guides.lead", icon: "blog" },
  { href: "/kalkulatory", title: "site.hubs.calculators.title", lead: "site.hubs.calculators.lead", icon: "calculators" },
  { href: "/plany", title: "site.hubs.plans.title", lead: "site.hubs.plans.lead", icon: "plan" },
  { href: "/narzedzia", title: "site.hubs.tools.title", lead: "site.hubs.tools.lead", icon: "watch" },
  { href: "/starty", title: "site.hubs.races.title", lead: "site.hubs.races.lead", icon: "races" },
];

/** "Today's pick": one guide and one calculator, curated in code (static, no data fetching). */
export const HOME_PICKS: (HomeCard & { meta: MessageKey; icon: IconName })[] = [
  { href: "/poradniki/jak-zaczac-biegac", title: "site.pick.guide.title", lead: "site.pick.guide.lead", meta: "site.pick.guide.meta", icon: "blog" },
  { href: "/kalkulatory/tempo-czas-dystans", title: "site.pick.calc.title", lead: "site.pick.calc.lead", meta: "site.pick.calc.meta", icon: "calculators" },
];

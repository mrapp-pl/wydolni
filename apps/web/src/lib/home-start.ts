import type { MessageKey } from "@wydolni/ui-tokens/i18n";
import type { IconName } from "@/components/ui/Icon";

export type HomeStartLink = { href: string; title: MessageKey; lead: MessageKey; icon: IconName };

/**
 * Skróty „Zacznij tutaj” na stronie głównej — wszystkie działają bez konta.
 * Pierwszy jest główny (wypełniona karta): kalkulator tempa, ten sam co zdanie w nagłówku strony.
 */
export const HOME_START_LINKS: HomeStartLink[] = [
  { href: "/kalkulatory/tempo-czas-dystans", title: "site.start.pace.title", lead: "site.start.pace.lead", icon: "calculators" },
  { href: "/narzedzia/marszobieg", title: "site.start.runWalk.title", lead: "site.start.runWalk.lead", icon: "watch" },
  { href: "/plany/od-zera-do-5-km", title: "site.start.plan5k.title", lead: "site.start.plan5k.lead", icon: "plan" },
  { href: "/kalkulatory/prognoza-wyniku", title: "site.start.predict.title", lead: "site.start.predict.lead", icon: "trends" },
];

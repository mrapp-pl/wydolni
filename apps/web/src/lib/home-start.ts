import type { MessageKey } from "@wydolni/ui-tokens/i18n";

/** Skróty „Zacznij tutaj” na stronie głównej — wszystkie działają bez konta. */
export const HOME_START_LINKS: { href: string; title: MessageKey; lead: MessageKey }[] = [
  { href: "/narzedzia/marszobieg", title: "site.start.runWalk.title", lead: "site.start.runWalk.lead" },
  { href: "/plany/od-zera-do-5-km", title: "site.start.plan5k.title", lead: "site.start.plan5k.lead" },
  { href: "/kalkulatory/tempo-czas-dystans", title: "site.start.pace.title", lead: "site.start.pace.lead" },
  { href: "/kalkulatory/prognoza-wyniku", title: "site.start.predict.title", lead: "site.start.predict.lead" },
];

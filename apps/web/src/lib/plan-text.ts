import { getPlanPage } from "@wydolni/core/plan-page";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";

/** Text of a /plany/<slug> page. Variants live in the server-only content bundle, base plans in the UI messages. Server use only. */
export function planText(slug: string, field: string): string {
  return getPlanPage(slug)?.variantOf ? tc(`planVariants.${slug}.${field}` as ContentKey) : t(`plany.${slug}.${field}` as MessageKey);
}

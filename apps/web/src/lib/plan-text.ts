import { PLAN_VARIANT_BASE } from "@wydolni/core/plan-variant-slugs";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";

/** Text of a /plany/<slug> page. Variants live in the server-only content bundle, base plans in the UI messages. Server use only. */
export function planText(slug: string, field: string): string {
  return slug in PLAN_VARIANT_BASE ? tc(`plans.variants.${slug}.${field}` as ContentKey) : t(`plany.${slug}.${field}` as MessageKey);
}

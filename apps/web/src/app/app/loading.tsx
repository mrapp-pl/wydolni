import { t } from "@wydolni/ui-tokens/i18n";
import { CARD_SURFACE } from "@/components/ui/Card";

// Szkielet panelu pokazywany przy wolnym przejściu między zakładkami: stała wysokość bloków, więc bez skoku układu.
export default function Loading() {
  return (
    <div aria-busy="true" role="status" className="flex flex-col gap-4">
      <span className="sr-only">{t("common.loading")}</span>
      <div aria-hidden="true" className="h-8 w-48 animate-pulse rounded-control bg-line motion-reduce:animate-none" />
      <div aria-hidden="true" className={`${CARD_SURFACE} h-40 animate-pulse motion-reduce:animate-none`} />
      <div aria-hidden="true" className={`${CARD_SURFACE} h-40 animate-pulse motion-reduce:animate-none`} />
    </div>
  );
}

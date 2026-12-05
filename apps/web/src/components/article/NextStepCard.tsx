import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { CARD_LINK, CARD_LINKED } from "@/components/ui/card-link";

/** The single best next action on a content page (UX direction §5.2): one card, the whole card is the link. */
export function NextStepCard({ href, label }: { href: string; label: string }) {
  return (
    <Card as="div" className={`${CARD_LINKED} flex max-w-prose flex-col gap-1`}>
      <h2 className="text-sm font-semibold text-accent">{t("site.article.nextStep")}</h2>
      <p className="text-md font-semibold text-ink">
        <Link href={href} className={CARD_LINK}>
          {label} →
        </Link>
      </p>
    </Card>
  );
}

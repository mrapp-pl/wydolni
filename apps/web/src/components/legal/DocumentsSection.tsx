import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { Badge, SectionTitle } from "@/components/plan/ui";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { legalLeadKey, legalNav } from "@/lib/legal-links";

/** Ustawienia → Dokumenty: lista Dokumentów z oznaczeniem wersji roboczej (`draft` liczy serwer: lib/legal.ts). */
export function DocumentsSection({ draft }: { draft: boolean }) {
  return (
    <Card aria-labelledby="settings-documents" className="flex flex-col gap-4">
      <div id="settings-documents" className="flex flex-col gap-2">
        <SectionTitle>{t("legal.settings.documents.title")}</SectionTitle>
        <p className="max-w-prose text-md text-muted">{t("legal.settings.documents.lead")}</p>
      </div>
      <ul className="flex flex-col divide-y divide-line">
        {legalNav.map((item) => (
          <li key={item.href}>
            <Link href={item.href} className="flex min-h-12 pointer-coarse:min-h-14 items-center gap-3 py-3">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-2 text-md font-medium text-ink">
                  {t(item.label)}
                  {draft ? <Badge tone="warn">{t("legal.settings.documents.draft")}</Badge> : null}
                </span>
                <span className="text-sm text-muted">{t(legalLeadKey(item.id))}</span>
              </span>
              <Icon name="chevronRight" size={18} className="shrink-0 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

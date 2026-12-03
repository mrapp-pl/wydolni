import { t } from "@wydolni/ui-tokens/i18n";
import type { FaqItem } from "./faq";

/** Visible FAQ under a tool; the same items feed the FAQPage JSON-LD on the page. */
export function ToolFaq({ items }: { items: FaqItem[] }) {
  return (
    <section className="flex max-w-prose flex-col gap-3 print:hidden">
      <h2 className="text-lg font-semibold text-ink">{t("calc.faq.title")}</h2>
      {items.map((f) => (
        <div key={f.q}>
          <h3 className="text-md font-semibold text-ink">{f.q}</h3>
          <p className="text-md text-ink">{f.a}</p>
        </div>
      ))}
    </section>
  );
}

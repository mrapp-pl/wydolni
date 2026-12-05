import { t } from "@wydolni/ui-tokens/i18n";

/** "W skrócie" box (UX direction §5.2): the page's one-sentence summary, right below the title. */
export function InShort({ children, id = "in-short" }: { children: string; id?: string }) {
  return (
    <section aria-labelledby={id} className="flex max-w-prose flex-col gap-1 rounded-card bg-accent-soft p-4">
      <h2 id={id} className="text-sm font-semibold text-accent">
        {t("site.article.inShort")}
      </h2>
      <p className="text-md text-ink">{children}</p>
    </section>
  );
}

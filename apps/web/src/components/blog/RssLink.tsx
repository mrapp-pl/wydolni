import { t } from "@wydolni/ui-tokens/i18n";

/** Samodzielny link do kanału RSS; cel dotyku min. 40 px (44 px na ekranie dotykowym). */
export function RssLink() {
  return (
    <p className="text-sm text-muted">
      <a
        href="/blog/rss.xml"
        className="inline-flex min-h-10 items-center text-accent underline underline-offset-2 pointer-coarse:min-h-11"
      >
        {t("blog.list.rss")}
      </a>
    </p>
  );
}

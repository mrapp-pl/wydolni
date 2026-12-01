import { buildChangelogRss } from "@wydolni/core/changelog";
import { CHANGELOG } from "@wydolni/core/changelog.data";
import { t } from "@wydolni/ui-tokens/i18n";
import { siteUrl } from "@/lib/blog";

// Kanał RSS 2.0 listy zmian (prerenderowany przy budowie — bez danych z żądania).
export function GET() {
  const body = buildChangelogRss(CHANGELOG, { baseUrl: siteUrl(), title: t("changes.rss.title"), description: t("changes.lead"), ideaLabel: t("changes.fromIdea") });
  return new Response(body, { headers: { "content-type": "application/rss+xml; charset=utf-8" } });
}

import { cacheLife } from "next/cache";
import { localDay } from "@wydolni/core/local-day";
import { racesForFeed } from "@wydolni/core/race-feeds";
import { racesToIcs } from "@wydolni/core/race-ics";
import { t } from "@wydolni/ui-tokens/i18n";
import { siteUrl } from "@/lib/blog";
import { readRaceCatalog } from "@/lib/race-catalog-files";

/** One city or distance feed (`/starty/kalendarz/<slug>.ics`), computed from the catalogue files and refreshed every few hours. */
async function buildFeedIcs(slug: string): Promise<string | null> {
  "use cache";
  cacheLife("hours");
  const today = localDay();
  const hit = racesForFeed(readRaceCatalog(), slug, today);
  if (!hit) return null;
  return racesToIcs(hit.races, new Date(), { today, baseUrl: siteUrl(), name: t("starty.feedName", { label: hit.feed.label }) });
}

export async function GET(_request: Request, { params }: { params: Promise<{ feed: string }> }) {
  const { feed } = await params;
  const slug = feed.endsWith(".ics") ? feed.slice(0, -4) : "";
  const ics = /^[a-z0-9-]{1,60}$/.test(slug) ? await buildFeedIcs(slug) : null;
  if (ics === null) return new Response("Not found", { status: 404 });
  return new Response(ics, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `attachment; filename="starty-${slug}.ics"`,
    },
  });
}

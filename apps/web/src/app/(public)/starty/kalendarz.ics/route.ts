import { cacheLife } from "next/cache";
import { localDay } from "@wydolni/core/local-day";
import { racesToIcs } from "@wydolni/core/race-ics";
import { t } from "@wydolni/ui-tokens/i18n";
import { siteUrl } from "@/lib/blog";
import { readRaceCatalog } from "@/lib/race-catalog-files";

/** Wszystkie nadchodzące starty katalogu jako jeden plik .ics; liczony z plików katalogu, odświeżany co kilka godzin. */
async function buildAllRacesIcs(): Promise<string> {
  "use cache";
  cacheLife("hours");
  return racesToIcs(readRaceCatalog(), new Date(), { today: localDay(), baseUrl: siteUrl(), name: t("starty.allIcsName") });
}

export async function GET() {
  return new Response(await buildAllRacesIcs(), {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": 'attachment; filename="starty-wydolni.ics"',
    },
  });
}

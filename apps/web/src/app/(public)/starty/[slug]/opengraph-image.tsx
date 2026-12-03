import { ImageResponse } from "next/og";
import { raceById, raceDistanceLabel } from "@wydolni/core/race-catalog";
import { raceOgLines } from "@/components/calc/og-text";
import { readRaceCatalog } from "@/lib/race-catalog-files";
import { colors } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";

// Link preview for a race page: name, city, date and distances from the race catalogue. No personal or health data.
// Text is ASCII-only because the built-in next/og font lacks Polish glyphs.
export const alt = t("og.alt");
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  const ids = readRaceCatalog().map((r) => r.id);
  return (ids.length > 0 ? ids : ["brak-startow"]).map((slug) => ({ slug }));
}

export default async function RaceOpengraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const race = raceById(readRaceCatalog(), (await params).slug);
  const c = colors.light;
  const lines = race ? raceOgLines(race.name, race.city, race.date, race.distancesKm.map(raceDistanceLabel)) : { headline: "Wydolni", sub: t("og.tagline") };
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 96, background: c.bg, color: c.ink }}>
        <div style={{ fontSize: 44, color: c.muted }}>Wydolni · Starty</div>
        <div style={{ fontSize: 100, fontWeight: 700, color: c.accent, marginTop: 24, lineHeight: 1.1 }}>{lines.headline}</div>
        <div style={{ fontSize: 52, marginTop: 16 }}>{lines.sub}</div>
        <div style={{ fontSize: 36, marginTop: 48, color: c.muted }}>wydolni.pl</div>
      </div>
    ),
    size,
  );
}

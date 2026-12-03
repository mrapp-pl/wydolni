import { ImageResponse } from "next/og";
import { getCityPage, readCityPages } from "@/lib/city-catalog-files";
import { cityOgLines } from "@/components/calc/og-text";
import { colors } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";

// Link preview for a city page: city name and the number of places listed on it. No personal or health data.
// Text is ASCII-only because the built-in next/og font lacks Polish glyphs.
export const alt = t("og.alt");
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function generateStaticParams() {
  return readCityPages().map((c) => ({ miasto: c.slug }));
}

export default async function CityOpengraphImage({ params }: { params: Promise<{ miasto: string }> }) {
  const city = getCityPage((await params).miasto);
  const c = colors.light;
  const lines = city ? cityOgLines(city.name, city.places.length) : { headline: "Wydolni", sub: t("og.tagline") };
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 96, background: c.bg, color: c.ink }}>
        <div style={{ fontSize: 44, color: c.muted }}>Wydolni · Bieganie</div>
        <div style={{ fontSize: 150, fontWeight: 700, color: c.accent, marginTop: 24, lineHeight: 1.1 }}>{lines.headline}</div>
        <div style={{ fontSize: 56, marginTop: 16 }}>{lines.sub}</div>
        <div style={{ fontSize: 36, marginTop: 48, color: c.muted }}>wydolni.pl</div>
      </div>
    ),
    size,
  );
}

import { ImageResponse } from "next/og";
import { calcOgLines } from "@/components/calc/og-text";
import { calcBySlug } from "@/components/calc/registry";
import { colors } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";

// Link preview for a calculator page: its name and one-line description. No personal or health data.
// Text is ASCII-only because the built-in next/og font lacks Polish glyphs.
// Rendered on first request, not at build (no generateStaticParams): keeps the deployment small; the CDN caches it for a day.
export const alt = t("og.alt");
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function CalculatorOpengraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const entry = calcBySlug((await params).slug);
  const c = colors.light;
  const lines = entry
    ? calcOgLines(t(`calc.calculators.${entry.id}.name`), t(`calc.calculators.${entry.id}.description`))
    : { headline: "Wydolni", sub: t("og.tagline") };
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 96, background: c.bg, color: c.ink }}>
        <div style={{ fontSize: 44, color: c.muted }}>Wydolni · Kalkulatory</div>
        <div style={{ fontSize: 88, fontWeight: 700, color: c.accent, marginTop: 24, lineHeight: 1.1 }}>{lines.headline}</div>
        <div style={{ fontSize: 44, marginTop: 24, lineHeight: 1.3 }}>{lines.sub}</div>
        <div style={{ fontSize: 36, marginTop: 48, color: c.muted }}>wydolni.pl</div>
      </div>
    ),
    { ...size, headers: { "cache-control": "public, max-age=86400, s-maxage=86400" } },
  );
}

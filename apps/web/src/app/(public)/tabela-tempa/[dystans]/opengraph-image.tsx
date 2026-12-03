import { ImageResponse } from "next/og";
import { paceTableBySlug } from "@wydolni/core/pace-table";
import { formatPace } from "@wydolni/core/time";
import { colors } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";

// Link preview for a pace table: distance and pace range from core. No health data.
// Text is ASCII-only because the built-in next/og font lacks Polish glyphs.
// Rendered on first request, not at build (no generateStaticParams): keeps the deployment small; the CDN caches it for a day.
export const alt = t("og.alt");
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const distanceLabel = (km: number) =>
  Math.abs(km - 21.0975) < 0.01 ? "Polmaraton" : Math.abs(km - 42.195) < 0.01 ? "Maraton" : `${String(km).replace(".", ",")} km`;

export default async function PaceTableOpengraphImage({ params }: { params: Promise<{ dystans: string }> }) {
  const def = paceTableBySlug((await params).dystans);
  const c = colors.light;
  const headline = def ? (def.ultra?.label ?? distanceLabel(def.distanceKm)) : "Wydolni";
  const sub = def ? `${formatPace(def.fromPaceSec)} - ${formatPace(def.toPaceSec)} /km` : t("og.tagline");
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 96, background: c.bg, color: c.ink }}>
        <div style={{ fontSize: 44, color: c.muted }}>Wydolni · Tabela tempa</div>
        <div style={{ fontSize: 150, fontWeight: 700, color: c.accent, marginTop: 24 }}>{headline}</div>
        <div style={{ fontSize: 72, marginTop: 16 }}>{sub}</div>
        <div style={{ fontSize: 36, marginTop: 48, color: c.muted }}>wydolni.pl</div>
      </div>
    ),
    { ...size, headers: { "cache-control": "public, max-age=86400, s-maxage=86400" } },
  );
}

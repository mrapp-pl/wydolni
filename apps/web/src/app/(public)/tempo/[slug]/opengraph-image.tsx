import { ImageResponse } from "next/og";
import { raceTargetBySlug, raceTargetPlan } from "@wydolni/core/race-targets";
import { colors } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";

// Link preview for a time-goal page: distance, goal and average pace (computed by core). No health data.
// Text is ASCII-only because the built-in next/og font lacks Polish glyphs.
// Rendered on first request, not at build (no generateStaticParams): keeps the deployment small; the CDN caches it for a day.
export const alt = t("og.alt");
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const DISTANCE_NAMES = { "3k": "3 km", "4k": "4 km", "5k": "5 km", "6k": "6 km", "7k": "7 km", "8k": "8 km", "10k": "10 km", "12k": "12 km", "15k": "15 km", "20k": "20 km", "25k": "25 km", "30k": "30 km", "50k": "50 km", "100k": "100 km", "10mi": "10 mil", hm: "Polmaraton", marathon: "Maraton" } as const;

export default async function TargetOpengraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const target = raceTargetBySlug((await params).slug);
  const c = colors.light;
  const plan = target ? raceTargetPlan(target) : null;
  const distanceName = target ? DISTANCE_NAMES[target.distance] : "";
  const headline = target ? target.label : "Wydolni";
  const sub = plan ? `${distanceName} - ${plan.averagePace} /km` : t("og.tagline");
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 96, background: c.bg, color: c.ink }}>
        <div style={{ fontSize: 44, color: c.muted }}>Wydolni · Tempo pod cel</div>
        <div style={{ fontSize: 160, fontWeight: 700, color: c.accent, marginTop: 24 }}>{headline}</div>
        <div style={{ fontSize: 72, marginTop: 16 }}>{sub}</div>
        <div style={{ fontSize: 36, marginTop: 48, color: c.muted }}>wydolni.pl</div>
      </div>
    ),
    { ...size, headers: { "cache-control": "public, max-age=86400, s-maxage=86400" } },
  );
}

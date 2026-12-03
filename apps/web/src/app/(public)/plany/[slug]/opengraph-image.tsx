import { ImageResponse } from "next/og";
import { getPlanPage, PUBLISHED_PLAN_SLUGS } from "@wydolni/core/plan-page";
import { planOgLines } from "@/components/calc/og-text";
import type { MessageKey } from "@wydolni/ui-tokens/i18n";
import { colors } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";

// Link preview for a training plan page: plan name, goal distance and number of weeks. No personal or health data.
// Text is ASCII-only because the built-in next/og font lacks Polish glyphs.
// Rendered on first request, not at build (no generateStaticParams): keeps the deployment small; the CDN caches it for a day.
export const alt = t("og.alt");
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function PlanOpengraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const spec = PUBLISHED_PLAN_SLUGS.includes(slug) ? getPlanPage(slug) : undefined;
  const c = colors.light;
  const lines = spec
    ? planOgLines(t(`plany.${slug}.h1` as MessageKey), t(`plany.${slug}.distanceName` as MessageKey), spec.weeks)
    : { headline: "Wydolni", sub: t("og.tagline") };
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 96, background: c.bg, color: c.ink }}>
        <div style={{ fontSize: 44, color: c.muted }}>Wydolni · Plany</div>
        <div style={{ fontSize: 130, fontWeight: 700, color: c.accent, marginTop: 24, lineHeight: 1.1 }}>{lines.headline}</div>
        <div style={{ fontSize: 64, marginTop: 16 }}>{lines.sub}</div>
        <div style={{ fontSize: 36, marginTop: 48, color: c.muted }}>wydolni.pl</div>
      </div>
    ),
    { ...size, headers: { "cache-control": "public, max-age=86400, s-maxage=86400" } },
  );
}

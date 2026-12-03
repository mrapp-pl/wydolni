import { ImageResponse } from "next/og";
import { glossaryBySlug } from "@wydolni/core/glossary";
import { glossaryOgLines } from "@/components/calc/og-text";
import { colors } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";

// Link preview for a glossary term: the term and the first sentence of its definition. No personal or health data.
// Text is ASCII-only because the built-in next/og font lacks Polish glyphs.
// Rendered on first request, not at build (no generateStaticParams): keeps the deployment small; the CDN caches it for a day.
export const alt = t("og.alt");
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function GlossaryOpengraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const entry = glossaryBySlug((await params).slug);
  const c = colors.light;
  const lines = entry ? glossaryOgLines(entry.term, entry.definition) : { headline: "Wydolni", sub: t("og.tagline") };
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 96, background: c.bg, color: c.ink }}>
        <div style={{ fontSize: 44, color: c.muted }}>Wydolni · Slownik</div>
        <div style={{ fontSize: 130, fontWeight: 700, color: c.accent, marginTop: 24, lineHeight: 1.1 }}>{lines.headline}</div>
        <div style={{ fontSize: 48, marginTop: 16 }}>{lines.sub}</div>
        <div style={{ fontSize: 36, marginTop: 48, color: c.muted }}>wydolni.pl</div>
      </div>
    ),
    { ...size, headers: { "cache-control": "public, max-age=86400, s-maxage=86400" } },
  );
}

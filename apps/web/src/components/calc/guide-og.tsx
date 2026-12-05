import { ImageResponse } from "next/og";
import { colors } from "@wydolni/ui-tokens";
import { asciiFold, truncateWords } from "./og-text";

/** Headline for a guide's link preview: the page title folded to ASCII (the built-in next/og font has no Polish glyphs), length-capped. */
export function guideOgHeadline(title: string): string {
  return truncateWords(asciiFold(title), 70) || "Wydolni";
}

/** Link-preview card for a guide (`/poradniki/<slug>`): the guide title only. No personal or health data. */
export function guideOgImage(title: string): ImageResponse {
  return labelledOgImage(title, "Wydolni · Poradnik");
}

/** Link-preview card for a tool, plan or calculator page: the page title only. */
export function toolOgImage(title: string): ImageResponse {
  return labelledOgImage(title, "Wydolni · Narzedzie");
}

function labelledOgImage(title: string, label: string): ImageResponse {
  const c = colors.light;
  const headline = guideOgHeadline(title);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 96, background: c.bg, color: c.ink }}>
        <div style={{ fontSize: 44, color: c.muted }}>{label}</div>
        <div style={{ fontSize: 76, fontWeight: 700, color: c.accent, marginTop: 24, lineHeight: 1.15 }}>{headline}</div>
        <div style={{ fontSize: 36, marginTop: 48, color: c.muted }}>wydolni.pl</div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}

import { ImageResponse } from "next/og";
import { colors } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";

// Domyślny podgląd linku (Open Graph / Twitter): znak i nazwa Wydolni w kolorach marki.
// Tekst bez polskich znaków, bo wbudowany font next/og ich nie obsługuje; ładowanie zewnętrznych fontów odpada.
export const alt = t("og.alt");
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  const c = colors.light;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          padding: 96,
          background: c.bg,
          color: c.ink,
        }}
      >
        <svg width="220" height="220" viewBox="0 0 64 64">
          <rect width="64" height="64" rx="15" fill={c.accent} />
          <polyline
            points="12,20 22,45 32,27 42,45 49,27"
            fill="none"
            stroke={c.onAccent}
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="53" cy="19" r="5" fill={c.onAccent} />
        </svg>
        <div style={{ display: "flex", flexDirection: "column", marginLeft: 72 }}>
          <div style={{ fontSize: 120, fontWeight: 700, color: c.accent }}>Wydolni</div>
          <div style={{ fontSize: 48, marginTop: 8, color: c.muted }}>{t("og.tagline")}</div>
        </div>
      </div>
    ),
    size,
  );
}

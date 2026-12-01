import { ImageResponse } from "next/og";
import { colors } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { predictCard } from "@/components/calc/predict-card";

// Karta PNG „Prognoza wyniku” do udostępnienia: przedziały czasu na kilku dystansach i wynik, z którego je policzono — bez imion i danych zdrowotnych.
// Tekst bez polskich znaków (font next/og ich nie obsługuje). Zły lub brak celu → 404.
const size = { width: 1200, height: 630 };

export function GET(request: Request) {
  const card = predictCard(new URL(request.url).searchParams);
  if (!card) return new Response("Not found", { status: 404 });
  const c = colors.light;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 56,
          background: c.bg,
          color: c.ink,
        }}
      >
        <div style={{ display: "flex", fontSize: 34, color: c.muted }}>{t("og.predictTitle")}</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          {card.rows.map((row) => (
            <div key={row.label} style={{ display: "flex", justifyContent: "space-between", fontSize: 50, marginTop: 10 }}>
              <div style={{ display: "flex", color: c.muted }}>{row.label}</div>
              <div style={{ display: "flex", fontWeight: 700, color: c.accent }}>{row.range}</div>
            </div>
          ))}
          <div style={{ display: "flex", fontSize: 34, color: c.muted, marginTop: 24 }}>{card.basis}</div>
        </div>
        <div style={{ display: "flex", fontSize: 28, color: c.muted }}>{t("og.predictFooter")}</div>
      </div>
    ),
    { ...size, headers: { "cache-control": "public, max-age=86400" } },
  );
}

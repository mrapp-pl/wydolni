import { ImageResponse } from "next/og";
import { colors } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { marathonCard } from "@/components/calc/marathon-card";

// Karta PNG „Prognoza maratonu” do udostępnienia: tylko przedział czasu i wynik, z którego go policzono — bez imion i danych zdrowotnych.
// Tekst bez polskich znaków (font next/og ich nie obsługuje). Zły lub brak celu → 404.
const size = { width: 1200, height: 630 };

export function GET(request: Request) {
  const card = marathonCard(new URL(request.url).searchParams);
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
          padding: 80,
          background: c.bg,
          color: c.ink,
        }}
      >
        <div style={{ display: "flex", fontSize: 40, color: c.muted }}>{t("og.marathonTitle")}</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 44, color: c.muted }}>{t("og.marathonLead")}</div>
          <div style={{ display: "flex", fontSize: 110, fontWeight: 700, color: c.accent, marginTop: 24 }}>{card.range}</div>
          <div style={{ display: "flex", fontSize: 44, color: c.muted, marginTop: 24 }}>{card.basis}</div>
        </div>
        <div style={{ display: "flex", fontSize: 32, color: c.muted }}>{t("og.marathonFooter")}</div>
      </div>
    ),
    { ...size, headers: { "cache-control": "public, max-age=86400" } },
  );
}

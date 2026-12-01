import { ImageResponse } from "next/og";
import { colors } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { trainingPacesCard } from "@/components/calc/training-paces-card";

// Karta PNG „Tempa treningowe” do udostepnienia: tempo 10 km i strefy z core — bez imion i danych zdrowotnych.
// Tekst bez polskich znakow (font next/og ich nie obsluguje). Zly lub brak wyniku → 404.
const size = { width: 1200, height: 630 };

export function GET(request: Request) {
  const card = trainingPacesCard(new URL(request.url).searchParams);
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
          padding: 70,
          background: c.bg,
          color: c.ink,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 36, color: c.muted }}>
          <div style={{ display: "flex" }}>{t("og.pacesTitle")}</div>
          <div style={{ display: "flex", color: c.accent, fontWeight: 700 }}>{card.hero}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          {card.rows.map((r) => (
            <div key={r.label} style={{ display: "flex", justifyContent: "space-between", fontSize: 50, marginTop: 10 }}>
              <div style={{ display: "flex", color: c.muted }}>{r.label}</div>
              <div style={{ display: "flex", fontWeight: 700 }}>{r.range}</div>
            </div>
          ))}
        </div>
        <div style={{ display: "flex", fontSize: 28, color: c.muted }}>{t("og.pacesFooter")}</div>
      </div>
    ),
    { ...size, headers: { "cache-control": "public, max-age=86400" } },
  );
}

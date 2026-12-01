import { ImageResponse } from "next/og";
import { colors } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { annualGoalCard } from "@/components/calc/annual-goal-card";

// Karta PNG „Mój cel” do udostępnienia: tylko cel, rok i rozkład na tydzień — bez imion i danych zdrowotnych.
// Tekst bez polskich znaków (font next/og ich nie obsługuje). Zły lub brak celu → 404.
const size = { width: 1200, height: 630 };

export function GET(request: Request) {
  const card = annualGoalCard(new URL(request.url).searchParams);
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
        <div style={{ display: "flex", fontSize: 40, color: c.muted }}>{t("og.annualGoalTitle")}</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 76, fontWeight: 700 }}>{card.headline}</div>
          <div style={{ display: "flex", fontSize: 96, fontWeight: 700, color: c.accent, marginTop: 24 }}>{card.perWeek}</div>
          <div style={{ display: "flex", fontSize: 44, color: c.muted, marginTop: 24 }}>{card.perRun}</div>
        </div>
        <div style={{ display: "flex", fontSize: 32, color: c.muted }}>{t("og.annualGoalFooter")}</div>
      </div>
    ),
    { ...size, headers: { "cache-control": "public, max-age=86400" } },
  );
}

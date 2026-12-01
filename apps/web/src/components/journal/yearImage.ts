// Obraz „Twój rok” (1080×1350, PNG) rysowany w przeglądarce — nic nie wychodzi z urządzenia, dopóki użytkownik
// sam go nie udostępni. Kolory i krój jak w aplikacji (paleta Leśna), liczby już policzone przez core.

import type { YearReview } from "@wydolni/core/year-review";

export interface YearImageText {
  title: string;
  heading: string;
  kmLabel: string;
  stats: { value: string; label: string }[];
  monthLabels: string[];
  footer: string;
}

const W = 1080;
const H = 1350;
const GREEN = "#0A7D4F";
const DARK = "#0F1A14";
const LIGHT = "#F4F2EC";
const MUTED = "rgba(244,242,236,0.72)";

export async function yearImage(review: YearReview, text: YearImageText, kmText: string): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  // Krój strony (Figtree) — czekamy, aż będzie wczytany, inaczej canvas użyje zastępczego.
  const family = getComputedStyle(document.body).fontFamily || "sans-serif";
  await document.fonts?.ready;
  const font = (weight: number, size: number) => `${weight} ${size}px ${family}`;

  ctx.fillStyle = DARK;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = GREEN;
  ctx.fillRect(0, 0, W, 14);

  ctx.fillStyle = MUTED;
  ctx.font = font(600, 40);
  ctx.fillText(text.title, 80, 130);
  ctx.fillStyle = LIGHT;
  ctx.font = font(800, 72);
  ctx.fillText(text.heading, 80, 220);

  ctx.font = font(800, 220);
  ctx.fillStyle = "#3DDC97";
  ctx.fillText(kmText, 72, 460);
  ctx.fillStyle = LIGHT;
  ctx.font = font(600, 48);
  ctx.fillText(text.kmLabel, 84, 530);

  // Statystyki w dwóch kolumnach.
  text.stats.slice(0, 6).forEach((s, i) => {
    const x = 80 + (i % 2) * 470;
    const y = 640 + Math.floor(i / 2) * 140;
    ctx.fillStyle = LIGHT;
    ctx.font = font(800, 64);
    ctx.fillText(s.value, x, y);
    ctx.fillStyle = MUTED;
    ctx.font = font(500, 34);
    ctx.fillText(s.label, x, y + 46);
  });

  // Słupki miesięcy.
  const top = 1010;
  const barH = 150;
  const max = Math.max(...review.monthlyKm, 1);
  const slot = (W - 160) / 12;
  review.monthlyKm.forEach((km, i) => {
    const h = Math.max(4, (km / max) * barH);
    const x = 80 + i * slot;
    ctx.fillStyle = km > 0 ? "#3DDC97" : "rgba(244,242,236,0.18)";
    ctx.fillRect(x + 8, top + barH - h, slot - 16, h);
    ctx.fillStyle = MUTED;
    ctx.font = font(500, 24);
    ctx.textAlign = "center";
    ctx.fillText(text.monthLabels[i] ?? "", x + slot / 2, top + barH + 36);
    ctx.textAlign = "start";
  });

  ctx.fillStyle = MUTED;
  ctx.font = font(600, 30);
  ctx.fillText(text.footer, 80, H - 60);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/png"));
}

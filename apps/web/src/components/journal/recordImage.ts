// Obraz „Mój rekord” (1080×1350, PNG) rysowany w przeglądarce, w stylu kart „Twój rok” i „Mój tydzień”.
// Przyjmuje tylko `RecordShareCard` z core (zamknięta lista pól) — bez mapy, tętna i wagi.

import type { RecordShareCard } from "@wydolni/core/record-share";

export interface RecordImageText {
  title: string;
  distance: string;
  timeLabel: string;
  stats: { value: string; label: string }[];
  footer: string;
}

const W = 1080;
const H = 1350;

export async function recordImage(card: RecordShareCard, text: RecordImageText): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  const family = getComputedStyle(document.body).fontFamily || "sans-serif";
  await document.fonts?.ready;
  const font = (weight: number, size: number) => `${weight} ${size}px ${family}`;
  const LIGHT = "#F4F2EC";
  const MUTED = "rgba(244,242,236,0.72)";

  ctx.fillStyle = "#0F1A14";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#0A7D4F";
  ctx.fillRect(0, 0, W, 14);

  ctx.fillStyle = MUTED;
  ctx.font = font(600, 40);
  ctx.fillText(text.title, 80, 130);
  ctx.fillStyle = LIGHT;
  ctx.font = font(800, 96);
  ctx.fillText(text.distance, 80, 260);

  ctx.fillStyle = "#3DDC97";
  ctx.font = font(800, card.time.length > 5 ? 200 : 260);
  ctx.fillText(card.time, 72, 620);
  ctx.fillStyle = LIGHT;
  ctx.font = font(600, 52);
  ctx.fillText(text.timeLabel, 84, 700);

  text.stats.slice(0, 2).forEach((s, i) => {
    const y = 880 + i * 150;
    ctx.fillStyle = LIGHT;
    ctx.font = font(800, 72);
    ctx.fillText(s.value, 80, y);
    ctx.fillStyle = MUTED;
    ctx.font = font(500, 36);
    ctx.fillText(s.label, 80, y + 48);
  });

  ctx.fillStyle = MUTED;
  ctx.font = font(600, 30);
  ctx.fillText(text.footer, 80, H - 60);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/png"));
}

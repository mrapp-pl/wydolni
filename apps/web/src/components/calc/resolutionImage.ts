// Karta „Moje postanowienie biegowe” (1080×1350, PNG) rysowana w przeglądarce — bez imienia, bez wysyłania na serwer.
// Liczby pochodzą z `resolutionPlan` (core); tu tylko układ. Kolory jak w karcie „Twój rok”.

import type { ResolutionStage } from "@wydolni/core/resolution-plan";

export interface ResolutionCardText {
  title: string;
  goalLine: string;
  summary: string;
  barsLabel: string;
  footer: string;
  /** krótkie etykiety miesięcy, w kolejności `stages` */
  monthLabels: string[];
}

export interface ResolutionBar {
  label: string;
  km: number;
  /** 0..1 względem najwyższego miesiąca */
  ratio: number;
}

/** Słupki osi: do 12 ostatnich etapów (karta ma stałą szerokość), wysokość względem maksimum. */
export function resolutionBars(stages: ResolutionStage[], monthLabels: string[]): ResolutionBar[] {
  const shown = stages.slice(0, 12);
  const max = Math.max(...shown.map((s) => s.toKm), 1);
  return shown.map((s, i) => ({ label: monthLabels[i] ?? "", km: s.toKm, ratio: s.toKm / max }));
}

const W = 1080;
const H = 1350;
const DARK = "#0F1A14";
const LIGHT = "#F4F2EC";
const MUTED = "rgba(244,242,236,0.72)";
const GREEN = "#0A7D4F";
const MINT = "#3DDC97";

export async function resolutionImage(stages: ResolutionStage[], text: ResolutionCardText): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  const family = getComputedStyle(document.body).fontFamily || "sans-serif";
  await document.fonts?.ready;
  const font = (weight: number, size: number) => `${weight} ${size}px ${family}`;

  ctx.fillStyle = DARK;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = GREEN;
  ctx.fillRect(0, 0, W, 14);

  ctx.fillStyle = LIGHT;
  ctx.font = font(800, 76);
  ctx.fillText(text.title, 80, 170);
  ctx.fillStyle = MINT;
  ctx.font = font(700, 54);
  ctx.fillText(text.goalLine, 80, 260);
  ctx.fillStyle = MUTED;
  ctx.font = font(600, 40);
  ctx.fillText(text.summary, 80, 330);

  ctx.font = font(600, 34);
  ctx.fillText(text.barsLabel, 80, 470);
  const bars = resolutionBars(stages, text.monthLabels);
  const top = 520;
  const barH = 560;
  const slot = (W - 160) / Math.max(bars.length, 1);
  bars.forEach((b, i) => {
    const h = Math.max(6, b.ratio * barH);
    const x = 80 + i * slot;
    ctx.fillStyle = MINT;
    ctx.fillRect(x + 6, top + barH - h, slot - 12, h);
    ctx.fillStyle = LIGHT;
    ctx.font = font(700, 28);
    ctx.textAlign = "center";
    ctx.fillText(String(b.km).replace(".", ","), x + slot / 2, top + barH - h - 14);
    ctx.fillStyle = MUTED;
    ctx.font = font(500, 26);
    ctx.fillText(b.label, x + slot / 2, top + barH + 42);
    ctx.textAlign = "start";
  });

  ctx.fillStyle = MUTED;
  ctx.font = font(600, 30);
  ctx.fillText(text.footer, 80, H - 60);

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob"))), "image/png"));
}

import { formatDistance, type PaceScenario } from "@wydolni/core/calculators";

/** Lock-screen sized card (portrait, ~19.5:9 phones). */
export const PACE_BAND_IMAGE = { width: 1170, height: 2532 } as const;

export interface PaceBandImageLabels {
  title: string;
  km: string;
  finish: string;
  half: string;
  footer: string;
}

/** Rows shown on the card: the plan scenario, one split per line. */
export function paceBandImageRows(scenario: PaceScenario, labels: Pick<PaceBandImageLabels, "km" | "finish" | "half">) {
  return scenario.points.map((p, i) => ({
    left:
      i === scenario.points.length - 1
        ? labels.finish
        : `${formatDistance(p.distanceKm, 2)} ${labels.km}${p.isHalf ? ` (${labels.half})` : ""}`,
    right: p.label,
  }));
}

/** Rows per column: one column up to 16 rows, otherwise two, so the numbers stay large. */
export function paceBandImageColumns(rowCount: number): number {
  return rowCount <= 16 ? 1 : 2;
}

/** Draws the card on a 2D canvas context: big splits on a dark background, readable at lock-screen size. */
export function drawPaceBandImage(ctx: CanvasRenderingContext2D, rows: { left: string; right: string }[], labels: PaceBandImageLabels, heading: string) {
  const { width, height } = PACE_BAND_IMAGE;
  const font = '"Helvetica Neue", Arial, system-ui, sans-serif';
  ctx.fillStyle = "#111111";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "alphabetic";

  const margin = 80;
  ctx.textAlign = "left";
  ctx.font = `700 64px ${font}`;
  ctx.fillText(labels.title, margin, 440);
  ctx.font = `400 52px ${font}`;
  ctx.fillStyle = "#cccccc";
  ctx.fillText(heading, margin, 520);

  const top = 600;
  const bottom = height - 160;
  const columns = paceBandImageColumns(rows.length);
  const perColumn = Math.ceil(rows.length / columns);
  const rowHeight = Math.min(130, (bottom - top) / perColumn);
  const fontSize = Math.round(rowHeight * (columns === 1 ? 0.5 : 0.42));
  const columnWidth = (width - margin * 2) / columns;
  ctx.font = `600 ${fontSize}px ${font}`;
  rows.forEach((row, i) => {
    const col = Math.floor(i / perColumn);
    const y = top + (i % perColumn) * rowHeight + rowHeight * 0.7;
    const x0 = margin + col * columnWidth;
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "left";
    ctx.fillText(row.left, x0, y);
    ctx.textAlign = "right";
    ctx.fillText(row.right, x0 + columnWidth - (columns === 2 && col === 0 ? 40 : 0), y);
  });

  ctx.textAlign = "left";
  ctx.fillStyle = "#999999";
  ctx.font = `400 44px ${font}`;
  ctx.fillText(labels.footer, margin, height - 90);
}

/**
 * Brand motif "elevation profile": a filled area under a line built from real altitude samples (metres).
 * Our own SVG, tokens only (`currentColor`). Pass `label` to expose it as an image; without it it is decorative.
 * No placements yet (decision 33) — this is the reusable building block for route and race pages.
 */
export interface ElevationShape {
  line: string;
  area: string;
  min: number;
  max: number;
  /** Total climb in metres (sum of positive steps on the input samples). */
  gain: number;
}

export function elevationShape(samples: readonly number[], width = 240, height = 48, pad = 2): ElevationShape | null {
  const pts = samples.filter((v) => Number.isFinite(v));
  if (pts.length < 2) return null;
  const min = Math.min(...pts);
  const max = Math.max(...pts);
  const range = max - min;
  const step = width / (pts.length - 1);
  const inner = height - pad * 2;
  const coords = pts.map((v, i) => {
    // flat route: draw it at mid-height instead of dividing by zero
    const share = range === 0 ? 0.5 : (v - min) / range;
    return [Math.round(i * step * 10) / 10, Math.round((pad + (1 - share) * inner) * 10) / 10] as const;
  });
  const line = coords.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x} ${y}`).join(" ");
  const area = `${line} L${coords[coords.length - 1]![0]} ${height} L0 ${height} Z`;
  let gain = 0;
  for (let i = 1; i < pts.length; i++) gain += Math.max(0, pts[i]! - pts[i - 1]!);
  return { line, area, min, max, gain: Math.round(gain) };
}

export function ElevationProfile({ samples, label, className = "" }: { samples: readonly number[]; label?: string; className?: string }) {
  const shape = elevationShape(samples);
  if (!shape) return null;
  return (
    <svg
      viewBox="0 0 240 48"
      preserveAspectRatio="none"
      focusable="false"
      className={`h-12 w-full text-accent ${className}`}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <path d={shape.area} fill="currentColor" opacity={0.16} />
      <path d={shape.line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

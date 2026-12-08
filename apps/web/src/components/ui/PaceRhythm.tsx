import { paceRhythmBars } from "@wydolni/ui-tokens/motifs";

export { paceRhythmBars };

/**
 * Brand motif "pace rhythm": one bar per split (km), height = how fast relative to the fastest split in the set
 * (taller = faster). Our own SVG, tokens only. Pass `label` to make it an image for screen readers;
 * without it the chart is decorative (`aria-hidden`).
 */
export function PaceRhythm({ paces, label, className = "" }: { paces: readonly number[]; label?: string; className?: string }) {
  const H = 32;
  const gap = 3;
  const barW = 6;
  const bars = paceRhythmBars(paces, H);
  const width = Math.max(1, bars.length) * (barW + gap) - gap;
  return (
    <svg
      viewBox={`0 0 ${width} ${H}`}
      preserveAspectRatio="none"
      focusable="false"
      className={`h-8 w-full text-accent ${className}`}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      {bars.map((h, i) => (
        <rect key={i} x={i * (barW + gap)} y={H - h} width={barW} height={h} rx={2} fill="currentColor" opacity={i === bars.indexOf(Math.max(...bars)) ? 1 : 0.55} />
      ))}
    </svg>
  );
}

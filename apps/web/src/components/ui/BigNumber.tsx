/**
 * The one way to show a headline number: tabular, bold, tight line height, unit in `muted` right next to it.
 * A number never appears without a unit or a label (UX direction decision 14) — pass `unit`, or put the label
 * in the surrounding component (`Stat`, `ToolCard`).
 *
 *   hero – 2.5rem (shrinks on very narrow screens), 3.5rem from `sm`, 4.5rem from `wide` (tool results)
 *   card – 2rem (cards, featured examples)
 *   tile – 24 px (dense dashboard tiles)
 */
export type BigNumberSize = "hero" | "card" | "tile";

const SIZE: Record<BigNumberSize, { value: string; unit: string }> = {
  hero: { value: "text-[clamp(1.75rem,10vw,2.5rem)] sm:text-[3.5rem] wide:text-[4.5rem]", unit: "text-lg font-medium" },
  card: { value: "text-[2rem]", unit: "text-sm font-medium" },
  tile: { value: "text-xl", unit: "text-sm font-medium" },
};

export function BigNumber({ value, unit, size = "card", className = "" }: { value: string; unit?: string; size?: BigNumberSize; className?: string }) {
  const s = SIZE[size];
  return (
    <span className={`flex flex-wrap items-baseline gap-x-1.5 text-ink ${className}`}>
      <span className={`${s.value} leading-none font-bold tabular-nums`}>{value}</span>
      {unit ? <span className={`${s.unit} text-muted`}>{unit}</span> : null}
    </span>
  );
}

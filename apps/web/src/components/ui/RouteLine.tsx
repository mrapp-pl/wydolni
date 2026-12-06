import { routePoints } from "@wydolni/ui-tokens/motifs";

/**
 * Brand motif: a thin elevation-profile line (our own SVG, tokens only). Purely decorative — `aria-hidden`.
 * `seed` picks one of a few fixed profiles so neighbouring uses do not look identical; no randomness (stable SSR).
 */
export function routeLinePath(seed = 0, width = 240, height = 16): string {
  return routePoints(seed, width, height)
    .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
}

export function RouteLine({ seed = 0, className = "" }: { seed?: number; className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 240 16" preserveAspectRatio="none" className={`h-4 w-full text-line-strong ${className}`}>
      <path d={routeLinePath(seed)} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

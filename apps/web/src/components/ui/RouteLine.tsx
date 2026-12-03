/**
 * Brand motif: a thin elevation-profile line (our own SVG, tokens only). Purely decorative — `aria-hidden`.
 * `seed` picks one of a few fixed profiles so neighbouring uses do not look identical; no randomness (stable SSR).
 */
const PROFILES: readonly (readonly number[])[] = [
  [12, 12, 10, 7, 8, 5, 6, 9, 7, 4, 5, 8, 10, 9, 6, 3, 5, 8, 11, 10],
  [10, 9, 9, 6, 4, 6, 8, 7, 5, 3, 4, 7, 9, 10, 8, 6, 4, 5, 8, 9],
  [11, 8, 5, 6, 9, 11, 9, 6, 3, 4, 7, 10, 11, 8, 5, 6, 9, 10, 8, 7],
];

export function routeLinePath(seed = 0, width = 240, height = 16): string {
  const profile = PROFILES[Math.abs(Math.trunc(seed)) % PROFILES.length]!;
  const step = width / (profile.length - 1);
  return profile.map((y, i) => `${i === 0 ? "M" : "L"}${(i * step).toFixed(1)} ${((y / 12) * (height - 2) + 1).toFixed(1)}`).join(" ");
}

export function RouteLine({ seed = 0, className = "" }: { seed?: number; className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 240 16" preserveAspectRatio="none" className={`h-4 w-full text-line-strong ${className}`}>
      <path d={routeLinePath(seed)} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

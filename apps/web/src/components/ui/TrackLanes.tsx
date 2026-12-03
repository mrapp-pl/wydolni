/**
 * Brand motif "track lanes": a few concentric lane lines bending like the curve of a running track.
 * Decorative backdrop for one hero per page (home, hub header) — `aria-hidden`, inherits colour from `text-line`.
 */
export function TrackLanes({ lanes = 5, className = "" }: { lanes?: number; className?: string }) {
  const n = Math.min(8, Math.max(2, Math.trunc(lanes)));
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 320 120" preserveAspectRatio="xMaxYMid slice" className={`pointer-events-none text-line ${className}`}>
      {Array.from({ length: n }, (_, i) => {
        const r = 30 + i * 14;
        return <path key={i} d={`M-10 ${60 + r} H200 A${r} ${r} 0 0 0 200 ${60 - r} H-10`} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />;
      })}
    </svg>
  );
}

// Route grade: average slope of a route from its length and total climb (or descent).
// Plain arithmetic, no model: grade % = climb / length x 100. Feeds the slope-pace and treadmill calculators.

export const ROUTE_GRADE_RANGE = {
  distanceKm: { min: 0.05, max: 1000 },
  climbM: { min: 0, max: 20000 },
} as const;

export interface RouteGradeResult {
  /** average grade [%], rounded to 0.1 */
  gradePct: number;
  /** slope angle [degrees], rounded to 0.1 */
  angleDeg: number;
  /** metres of climb per kilometre, rounded to 0.1 */
  climbPerKm: number;
  /** true when the grade is above the 15 % where most runners walk */
  steep: boolean;
}

/** null for a distance or climb outside the range, or a climb larger than the route length (impossible slope). */
export function routeGrade(distanceKm: number, climbM: number): RouteGradeResult | null {
  if (!Number.isFinite(distanceKm) || distanceKm < ROUTE_GRADE_RANGE.distanceKm.min || distanceKm > ROUTE_GRADE_RANGE.distanceKm.max) return null;
  if (!Number.isFinite(climbM) || climbM < ROUTE_GRADE_RANGE.climbM.min || climbM > ROUTE_GRADE_RANGE.climbM.max) return null;
  const lengthM = distanceKm * 1000;
  if (climbM >= lengthM) return null;
  const grade = (climbM / lengthM) * 100;
  const round1 = (x: number) => Math.round(x * 10) / 10;
  return {
    gradePct: round1(grade),
    angleDeg: round1((Math.atan(climbM / lengthM) * 180) / Math.PI),
    climbPerKm: round1(climbM / distanceKm),
    steep: grade > 15,
  };
}

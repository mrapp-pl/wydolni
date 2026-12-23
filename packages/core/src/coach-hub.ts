// Coach ↔ athlete hub: which parts of an athlete's account a coach may open, from the permissions of an active
// `coach_links` row. The database (RLS, `private.coach_can`) is the real gate; this only decides what to show,
// so a section is never drawn for data the coach cannot read. Pure functions, no I/O.

/** Every permission a coach link can carry (enum `public.coach_permission`; `nutrition_read` comes with the full invite). */
export const COACH_PERMISSIONS = [
  "activities",
  "plan_read",
  "plan_write",
  "zones_read",
  "zones_write",
  "races_read",
  "wellness_read",
  "strength_read",
  "strength_write",
  "nutrition_read",
] as const;
export type CoachPermission = (typeof COACH_PERMISSIONS)[number];

/** Sections of the athlete hub, in display order. */
export const COACH_HUB_SECTIONS = ["activities", "analysis", "plan", "races", "zones", "health", "nutrition", "strength"] as const;
export type CoachHubSection = (typeof COACH_HUB_SECTIONS)[number];

const isPermission = (value: unknown): value is CoachPermission =>
  typeof value === "string" && (COACH_PERMISSIONS as readonly string[]).includes(value);

/** Cleans permissions from the database or the network: known values only, no repeats, fixed order. */
export function parseCoachPermissions(value: unknown): CoachPermission[] {
  if (!Array.isArray(value)) return [];
  const picked = new Set(value.filter(isPermission));
  return COACH_PERMISSIONS.filter((p) => picked.has(p));
}

/** Permissions that open each section (any one is enough). */
const SECTION_NEEDS: Record<CoachHubSection, readonly CoachPermission[]> = {
  activities: ["activities"],
  analysis: ["activities"],
  plan: ["plan_read", "plan_write"],
  races: ["races_read"],
  zones: ["zones_read"],
  health: ["wellness_read"],
  nutrition: ["nutrition_read"],
  strength: ["strength_read", "strength_write"],
};

/** Hub sections the coach may open, in display order (empty = nothing shared). */
export function coachHubSections(permissions: readonly CoachPermission[]): CoachHubSection[] {
  const have = new Set(permissions);
  return COACH_HUB_SECTIONS.filter((s) => SECTION_NEEDS[s].some((p) => have.has(p)));
}

/** Areas to list next to an athlete's name ("Treningi", "Plan"…): the sections without the derived "analysis". */
export function coachSharedAreas(permissions: readonly CoachPermission[]): CoachHubSection[] {
  return coachHubSections(permissions).filter((s) => s !== "analysis");
}

/** Can the coach write the coach note on a plan day (`plan_write`)? */
export const canWriteCoachNote = (permissions: readonly CoachPermission[]): boolean => permissions.includes("plan_write");

/** Can the coach add, change, move and delete workouts of the running plan (`plan_write`, and `plan_read` to see what is there)? */
export const canEditRunningPlan = (permissions: readonly CoachPermission[]): boolean =>
  permissions.includes("plan_write") && permissions.includes("plan_read");

/** Can the coach edit the strength plan (`strength_write`)? */
export const canEditStrengthPlan = (permissions: readonly CoachPermission[]): boolean => permissions.includes("strength_write");

/** Can the coach add a new version of the athlete's zones and test results (never edit or delete one)? */
export const canAddZones = (permissions: readonly CoachPermission[]): boolean =>
  permissions.includes("zones_read") && permissions.includes("zones_write");

/** The section to open: the requested one when it is allowed, otherwise the first allowed, otherwise null. */
export function pickCoachHubSection(requested: string | null | undefined, visible: readonly CoachHubSection[]): CoachHubSection | null {
  const wanted = visible.find((s) => s === requested);
  return wanted ?? visible[0] ?? null;
}

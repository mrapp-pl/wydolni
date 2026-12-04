// Variant /plany pages (plan length / days per week) → slug of their base plan page.
// Kept dependency-free so client code (e.g. edit-on-GitHub mapping) can read it without pulling in the plan generator.
export const PLAN_VARIANT_BASE: Readonly<Record<string, string>> = {
  "5-km-8-tygodni": "5-km",
  "10-km-8-tygodni": "10-km",
  "10-km-5-dni": "10-km",
  "polmaraton-10-tygodni": "polmaraton",
  "polmaraton-16-tygodni": "polmaraton",
  "maraton-20-tygodni": "maraton",
  "maraton-4-dni": "maraton",
};

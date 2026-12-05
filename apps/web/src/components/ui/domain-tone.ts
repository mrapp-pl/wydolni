import type { Domain } from "@wydolni/ui-tokens";

// Literal class names so Tailwind sees them. The area colour is carried by marks only (ring, bar, chip) —
// numbers and labels stay in `ink` / `muted`, and a mark is always paired with a word or an icon.
export const DOMAIN_STROKE: Record<Domain, string> = { move: "stroke-move", food: "stroke-food", body: "stroke-body", rest: "stroke-rest" };
export const DOMAIN_STROKE_TRACK: Record<Domain, string> = {
  move: "stroke-move/22",
  food: "stroke-food/22",
  body: "stroke-body/22",
  rest: "stroke-rest/22",
};
export const DOMAIN_FILL: Record<Domain, string> = { move: "bg-move", food: "bg-food", body: "bg-body", rest: "bg-rest" };
export const DOMAIN_TRACK: Record<Domain, string> = { move: "bg-move/22", food: "bg-food/22", body: "bg-body/22", rest: "bg-rest/22" };

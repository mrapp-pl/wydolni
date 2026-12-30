"use client";

import { createStrengthRepo } from "@wydolni/data/strength";
import { getStore } from "@/lib/data";

let cached: ReturnType<typeof createStrengthRepo> | null = null;

/** Repozytorium treningu siłowego w trybie lokalnym (localStorage). Tylko w komponentach klienckich, po zamontowaniu. */
export function strengthRepo(): ReturnType<typeof createStrengthRepo> {
  if (!cached) cached = createStrengthRepo(getStore());
  return cached;
}

/**
 * The plan named in the address (`?plan=<id>`, link from a just started ready plan); an unknown id opens the usual one.
 * Call it while loading, not while rendering: during a click on a link the address still is the previous page's.
 */
export function linkedPlan(): string | null {
  return new URLSearchParams(window.location.search).get("plan");
}

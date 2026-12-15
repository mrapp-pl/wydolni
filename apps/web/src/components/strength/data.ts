"use client";

import { createStrengthRepo } from "@wydolni/data/strength";
import { getStore } from "@/lib/data";

let cached: ReturnType<typeof createStrengthRepo> | null = null;

/** Repozytorium treningu siłowego w trybie lokalnym (localStorage). Tylko w komponentach klienckich, po zamontowaniu. */
export function strengthRepo(): ReturnType<typeof createStrengthRepo> {
  if (!cached) cached = createStrengthRepo(getStore());
  return cached;
}

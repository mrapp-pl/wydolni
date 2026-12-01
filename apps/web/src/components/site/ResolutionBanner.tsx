"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { todayLocal } from "@wydolni/core/calendar";
import { isResolutionSeason } from "@wydolni/core/resolution-plan";

const subscribeNever = () => () => undefined;

// Teksty z propsów (strona główna jest serwerowa): komponent kliencki nie ciągnie słownika do paczki (#962).
/** Jedna linia z linkiem do /postanowienie tylko w sezonie noworocznym (26.12–15.01). Data po stronie klienta — strona główna zostaje statyczna. */
export function ResolutionBanner({ today, text, cta }: { today?: string; text: string; cta: string }) {
  const day = useSyncExternalStore(subscribeNever, () => today ?? todayLocal(), () => today ?? null);
  if (!day || !isResolutionSeason(day)) return null;
  return (
    <p className="pb-8 text-md text-ink">
      {text}{" "}
      <Link href="/postanowienie" className="inline-flex min-h-11 items-center font-semibold text-accent underline">
        {cta}
      </Link>
    </p>
  );
}

"use client";

import { useEffect } from "react";

/** Przenosi człowieka na kalkulator (adres względny, ten sam serwis); roboty komunikatorów czytają tylko metadane. */
export function RedirectNow({ to }: { to: string }) {
  useEffect(() => {
    if (to.startsWith("/") && !to.startsWith("//")) window.location.replace(to);
  }, [to]);
  return null;
}

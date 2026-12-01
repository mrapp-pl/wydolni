"use client";

import { usePathname } from "next/navigation";
import { isContentPath } from "@/lib/feedback-links";
import { FixTextLink } from "./FixTextLink";

/** „Popraw ten tekst” w stopce stron treści (poradniki, plany, słownik, blog, starty, katalog). Ukryty w druku. */
export function ContentFixLink({ label, newTab }: { label: string; newTab: string }) {
  const pathname = usePathname() ?? "/";
  if (!isContentPath(pathname)) return null;
  return <FixTextLink path={pathname} title={pathname} label={label} newTab={newTab} className="print:hidden" />;
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { isCurrentPath } from "@wydolni/core/nav-path";
import { currentLinkClass } from "./nav-link-class";

/** Link menu publicznego: na bieżącej stronie ma aria-current="page" (czytniki ekranu) i pogrubienie. */
export function NavLink({ href, className, ...rest }: ComponentProps<typeof Link> & { href: string }) {
  const pathname = usePathname();
  const current = pathname !== null && isCurrentPath(pathname, href);
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={current ? currentLinkClass(className) : className}
      {...rest}
    />
  );
}

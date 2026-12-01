import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { ButtonLink } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";
import { siteNav } from "@/lib/navigation";
import { MobileMenu } from "./MobileMenu";
import { NavLink } from "./NavLink";

export function SiteHeader() {
  return (
    <header className="border-b border-line bg-surface">
      <div className="relative mx-auto flex h-16 max-w-content items-center gap-4 px-4 sm:px-6">
        <Link href="/" className="inline-flex min-h-11 items-center rounded-control">
          <Logo />
        </Link>
        <nav aria-label={t("nav.mainMenu")} className="hidden flex-1 wide:block">
          <ul className="flex gap-1">
            {siteNav.map((item) => (
              <li key={item.href}>
                <NavLink
                  href={item.href}
                  className="inline-flex min-h-10 pointer-coarse:min-h-11 items-center rounded-control px-3 text-md font-medium text-muted hover:text-ink"
                >
                  {t(item.label)}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        {/* Opakowanie, bo ButtonLink ma własne inline-flex, które nadpisałoby `hidden`. */}
        <div className="ml-auto hidden items-center gap-2 wide:flex">
          <ButtonLink href="/logowanie" variant="ghost">
            {t("auth.login.submit")}
          </ButtonLink>
          <ButtonLink href="/app" variant="secondary">
            {t("nav.openApp")}
          </ButtonLink>
        </div>
        <MobileMenu
          label={t("nav.mainMenu")}
          items={[
            ...siteNav.map((item) => ({ href: item.href, label: t(item.label) })),
            { href: "/app", label: t("nav.openApp") },
            { href: "/logowanie", label: t("auth.login.submit") },
          ]}
        />
      </div>
    </header>
  );
}

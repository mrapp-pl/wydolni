import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { AccountGate } from "@/components/auth/AccountGate";
import { PanelJump } from "@/components/panel/PanelJump";
import { PanelShortcuts } from "@/components/panel/PanelShortcuts";
import { PanelSidebar, PanelSidebarStatic, PanelTabBar, PanelTabBarStatic } from "@/components/panel/PanelNav";
import { ScreenReportLink } from "@/components/panel/ScreenReportLink";
import { OfflineBanner } from "@/components/pwa/ServiceWorker";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { SkipLink } from "@/components/site/SkipLink";

// Panel zalogowanego — poza wyszukiwarkami. Logowanie dojdzie w osobnej sesji (S3 + auth).
export const metadata: Metadata = {
  title: { default: t("nav.dashboard"), template: `%s · ${t("app.name")}` },
  robots: { index: false, follow: false },
};

export default function PanelLayout({ children }: LayoutProps<"/app">) {
  return (
    <div className="flex flex-1">
      <SkipLink />
      <PanelShortcuts />
      <aside className="sticky top-0 hidden h-dvh w-[var(--layout-sidebar)] shrink-0 flex-col gap-5 overflow-y-auto border-r border-line px-3 py-5 wide:flex">
        <Link href="/app" className="inline-flex min-h-11 items-center rounded-control px-2.5">
          <Logo />
        </Link>
        <PanelJump />
        <Suspense fallback={<PanelSidebarStatic />}>
          <PanelSidebar />
        </Suspense>
        <Link href="/" className="mt-auto flex min-h-9 items-center gap-2 px-2.5 text-sm font-medium text-muted hover:text-ink pointer-coarse:min-h-11">
          <Icon name="arrowLeft" size={18} />
          {t("nav.backToSite")}
        </Link>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <OfflineBanner />
        <header className="flex h-12 items-center justify-between border-b border-line bg-surface px-4 wide:hidden">
          <Link href="/app" className="inline-flex min-h-11 items-center rounded-control">
            <Logo />
          </Link>
          <div className="flex items-center gap-1">
            <PanelJump compact />
            <Link href="/" className="flex min-h-10 pointer-coarse:min-h-11 items-center text-sm font-medium text-muted hover:text-ink">
              {t("nav.backToSite")}
            </Link>
          </div>
        </header>
        <main id="tresc" tabIndex={-1} className="mx-auto focus:outline-none flex w-full max-w-content flex-1 flex-col gap-4 px-4 pt-4 pb-24 sm:px-6 wide:px-8 wide:py-6">
          <AccountGate />
          {children}
          <Suspense fallback={null}>
            <ScreenReportLink />
          </Suspense>
        </main>
      </div>

      <Suspense fallback={<PanelTabBarStatic />}>
        <PanelTabBar />
      </Suspense>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { t } from "@wydolni/ui-tokens/i18n";
import { SkipLink } from "@/components/site/SkipLink";
import { Icon } from "@/components/ui/Icon";
import { isAdminEnabled } from "@/lib/admin";

// Tytuł tylko gdy panel działa — wyłączony panel nie zdradza nawet nazwy w <title> strony 404.
export function generateMetadata(): Metadata {
  const robots = { index: false, follow: false, nocache: true };
  return isAdminEnabled() ? { title: t("blog.admin.title"), robots } : { robots };
}

// Panel redakcji tylko lokalnie (next dev albo ADMIN_LOCAL=true). W zwykłym buildzie produkcyjnym → 404.
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  if (!isAdminEnabled()) notFound();
  return (
    <>
      <SkipLink />
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-content items-center gap-4 px-4 sm:px-6">
          <Link href="/admin" className="text-lg font-bold tracking-tight text-ink">
            {t("app.name")} · {t("blog.admin.title")}
          </Link>
          <Link href="/blog" className="ml-auto inline-flex min-h-10 pointer-coarse:min-h-11 items-center gap-2 text-sm font-medium text-muted hover:text-ink">
            <Icon name="arrowLeft" size={18} />
            {t("nav.blog")}
          </Link>
        </div>
      </header>
      <main id="tresc" tabIndex={-1} className="mx-auto focus:outline-none flex w-full max-w-content flex-1 flex-col gap-4 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </>
  );
}

import type { Metadata } from "next";
import { t } from "@wydolni/ui-tokens/i18n";
import { NotFoundContent } from "@/components/site/NotFoundContent";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SkipLink } from "@/components/site/SkipLink";

// Nieznane adresy i notFound() spoza stron publicznych (domyślne 404 Next.js było po angielsku).
// Renderuje się tylko w głównym layoucie, więc nagłówek i stopka strony są tutaj.
export const metadata: Metadata = { title: t("site.notFound.title") };

export default function NotFound() {
  return (
    <>
      <SkipLink />
      <SiteHeader />
      <main id="tresc" tabIndex={-1} className="mx-auto focus:outline-none flex w-full max-w-content flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
        <NotFoundContent />
      </main>
      <SiteFooter />
    </>
  );
}

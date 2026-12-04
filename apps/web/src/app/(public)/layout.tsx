import { t } from "@wydolni/ui-tokens/i18n";
import { SiteBottomNav } from "@/components/site/SiteBottomNav";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SkipLink } from "@/components/site/SkipLink";
import { SiteHeader } from "@/components/site/SiteHeader";

export default function PublicLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SkipLink />
      <SiteHeader />
      <main id="tresc" tabIndex={-1} className="mx-auto focus:outline-none flex w-full max-w-content flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
        {children}
      </main>
      {/* Na telefonie dolny pasek jest przyklejony, więc stopka dostaje dolny odstęp (pasek 56 px + safe-area). */}
      <div className="pb-[calc(3.5rem+env(safe-area-inset-bottom))] wide:pb-0 print:pb-0">
        <SiteFooter />
      </div>
      <SiteBottomNav />
    </>
  );
}

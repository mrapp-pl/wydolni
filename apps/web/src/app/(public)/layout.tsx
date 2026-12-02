import { t } from "@wydolni/ui-tokens/i18n";
import { ContentFixLink } from "@/components/site/ContentFixLink";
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
        <ContentFixLink label={t("site.feedback.fixText")} reportLabel={t("site.feedback.reportPage")} newTab={t("site.feedback.newTab")} editLabel={t("site.feedback.editOnGithub")} />
      </main>
      <SiteFooter />
    </>
  );
}

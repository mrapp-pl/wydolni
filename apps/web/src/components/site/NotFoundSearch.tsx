import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";

/** Plain GET form to /szukaj — works without JavaScript and does not change the 404 status of the page. */
export function NotFoundSearch() {
  return (
    <form action="/szukaj" method="get" role="search" aria-label={t("site.search.notFoundLabel")} className="flex max-w-prose flex-wrap items-end gap-3">
      <Field label={t("site.search.label")} name="q" type="search" maxLength={100} autoComplete="off" className="min-w-0 flex-1" />
      <Button type="submit">{t("site.search.submit")}</Button>
    </form>
  );
}

import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";

/**
 * Plain GET form to /szukaj — works without JavaScript and does not change the 404 status of the page.
 * Server-rendered markup only (no client component): this block ships inside every page's not-found boundary,
 * so it must not add to the shared JS bundle.
 */
export function NotFoundSearch() {
  const inputId = "not-found-search";
  return (
    <form action="/szukaj" method="get" role="search" aria-label={t("site.search.notFoundLabel")} className="flex max-w-prose flex-wrap items-end gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <label htmlFor={inputId} className="text-sm font-medium text-ink">
          {t("site.search.label")}
        </label>
        <input
          id={inputId}
          name="q"
          type="search"
          enterKeyHint="search"
          maxLength={100}
          autoComplete="off"
          className="min-h-11 w-full rounded-card border border-line-strong bg-surface px-3 text-md text-ink"
        />
      </div>
      <Button type="submit">{t("site.search.submit")}</Button>
    </form>
  );
}

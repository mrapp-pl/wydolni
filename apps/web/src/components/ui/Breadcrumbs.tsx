import Link from "next/link";

export type Crumb = { name: string; path: string };

/**
 * Visual breadcrumb trail. The last crumb is the current page (`aria-current="page"`, not a link).
 * Pair it with `breadcrumbJsonLd` using the same crumbs so the visible and structured trails never differ.
 */
export function Breadcrumbs({ crumbs, label }: { crumbs: Crumb[]; label: string }) {
  if (crumbs.length < 2) return null;
  const last = crumbs.length - 1;
  return (
    <nav aria-label={label}>
      <ol className="flex list-none flex-wrap items-center gap-x-2 gap-y-1 p-0 text-sm text-muted">
        {crumbs.map((crumb, i) => (
          <li key={crumb.path} className="flex items-center gap-2">
            {i === last ? (
              <span aria-current="page" className="text-ink">
                {crumb.name}
              </span>
            ) : (
              <>
                <Link
                  href={crumb.path}
                  className="inline-flex min-h-6 items-center underline-offset-2 hover:underline pointer-coarse:min-h-11"
                >
                  {crumb.name}
                </Link>
                <span aria-hidden="true">›</span>
              </>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

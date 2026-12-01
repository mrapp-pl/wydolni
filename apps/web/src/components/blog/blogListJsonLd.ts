import type { Post } from "@wydolni/agents/content";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd } from "@/components/calc/seo";

/** Graf JSON-LD listy bloga: CollectionPage + ItemList wpisów + okruszki. Pusty blog (strona noindex): same okruszki, bez CollectionPage i ItemList. */
export function blogListJsonLdGraph(posts: readonly Post[]): object[] {
  const crumbs = breadcrumbJsonLd([
    { name: t("calc.common.home"), path: "/" },
    { name: t("site.sections.blog.title"), path: "/blog" },
  ]);
  if (posts.length === 0) return [crumbs];
  return [
    {
      "@type": "CollectionPage",
      name: t("site.sections.blog.title"),
      description: t("site.sections.blog.lead"),
      url: absoluteUrl("/blog"),
      inLanguage: "pl-PL",
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: posts.length,
        itemListElement: posts.map(({ frontmatter }, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: frontmatter.title,
          url: absoluteUrl(`/blog/${frontmatter.slug}`),
        })),
      },
    },
    crumbs,
  ];
}

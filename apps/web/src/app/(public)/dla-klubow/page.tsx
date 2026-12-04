import type { Metadata } from "next";
import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";
import { absoluteUrl, breadcrumbJsonLd, jsonLdHtml, OG_IMAGE, CONTENT_MODIFIED } from "@/components/calc/seo";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Card } from "@/components/ui/Card";
import { CodeBlock } from "@/components/ui/CodeBlock";
import { Disclosure } from "@/components/ui/Disclosure";
import { PageHeader } from "@/components/ui/PageHeader";

const PATH = "/dla-klubow";
const TITLE = t("clubs.title");
const DESCRIPTION = t("clubs.description");

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: absoluteUrl(PATH) },
  openGraph: { title: TITLE, description: DESCRIPTION, url: absoluteUrl(PATH), locale: "pl_PL", type: "website", images: [OG_IMAGE] },
};

const TOOLS = [
  { id: "paceBand", href: "/narzedzia/tabliczka-tempa" },
  { id: "groupSession", href: "/narzedzia/trening-grupowy" },
  { id: "outline", href: "/narzedzia/konspekt-zajec" },
  { id: "startCard", href: "/narzedzia/karta-startu" },
  { id: "startBag", href: "/narzedzia/torba-startowa" },
  { id: "paceTable", href: "/tabela-tempa/10-km" },
] as const;
const EMBEDS = ["pace", "predict"] as const;
const FAQ = ["cost", "data", "partner", "share"] as const;
const NOT = ["one", "two", "three"] as const;

export default function ClubsPage() {
  const crumbs = [
    { name: t("calc.common.home"), path: "/" },
    { name: t("clubs.name"), path: PATH },
  ];
  const graph = [
    { "@type": "WebPage", name: TITLE, description: DESCRIPTION, url: absoluteUrl(PATH), inLanguage: "pl-PL", dateModified: CONTENT_MODIFIED },
    {
      "@type": "FAQPage",
      mainEntity: FAQ.map((id) => ({
        "@type": "Question",
        name: t(`clubs.faq.${id}.q`),
        acceptedAnswer: { "@type": "Answer", text: t(`clubs.faq.${id}.a`) },
      })),
    },
    breadcrumbJsonLd(crumbs),
  ];
  return (
    <>
      <Breadcrumbs crumbs={crumbs} label={t("site.article.crumbsLabel")} />
      <PageHeader title={t("clubs.name")} lead={t("clubs.lead")} />
      <section aria-labelledby="clubs-tools" className="flex max-w-prose flex-col gap-3">
        <h2 id="clubs-tools" className="text-lg font-semibold text-ink">
          {t("clubs.toolsTitle")}
        </h2>
        <ul className="flex flex-col gap-3">
          {TOOLS.map((tool) => (
            <li key={tool.id}>
              <Card as="div">
                <p className="text-md text-ink">{t(`clubs.tools.${tool.id}.text`)}</p>
                <p className="mt-2">
                  <Link href={tool.href} className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
                    {t(`clubs.tools.${tool.id}.link`)}
                  </Link>
                </p>
              </Card>
            </li>
          ))}
        </ul>
      </section>
      <p className="max-w-prose text-md text-ink">
        <Link href="/narzedzia" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
          {t("calc.index.toolsTitle")}
        </Link>
      </p>
      <p className="max-w-prose text-md text-ink">
        <Link href="/dla-klubow/zestaw" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
          {t("clubs.kit.name")}
        </Link>
        {" — "}
        {t("clubs.kit.lead")}
      </p>
      <p className="max-w-prose text-md text-ink">
        <Link href="/narzedzia/planer-wydarzenia" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
          {t("clubs.planner.name")}
        </Link>
        {" — "}
        {t("clubs.planner.description")}
      </p>
      <p className="max-w-prose text-md text-ink">
        <Link href="/dla-klubow/plakat" className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-2">
          {t("clubs.poster.link")}
        </Link>
        {" — "}
        {t("clubs.poster.linkText")}
      </p>
      <section aria-labelledby="clubs-embed" className="flex max-w-prose flex-col gap-3">
        <h2 id="clubs-embed" className="text-lg font-semibold text-ink">
          {t("clubs.embedTitle")}
        </h2>
        <p className="text-md text-ink">{t("clubs.embedLead")}</p>
        {EMBEDS.map((id) => {
          const item = t(`clubs.embedItems.${id}.name`);
          const src = absoluteUrl(t(`clubs.embedItems.${id}.path`));
          const snippet = `<iframe src="${src}" title="${t(`clubs.embedItems.${id}.title`)}" width="100%" height="460" style="border:0" loading="lazy"></iframe>`;
          return (
            <Card as="div" key={id}>
              <p className="font-semibold text-ink">{item}</p>
              <CodeBlock label={t("clubs.codeLabel", { name: item })} className="mt-2 bg-surface">
                {snippet}
              </CodeBlock>
            </Card>
          );
        })}
      </section>
      <div className="max-w-prose">
        <Disclosure summary={t("clubs.faqTitle")}>
          <div className="flex flex-col gap-3">
        <dl className="flex flex-col gap-3">
          {FAQ.map((id) => (
            <Card as="div" key={id}>
              <dt className="font-semibold text-ink">{t(`clubs.faq.${id}.q`)}</dt>
              <dd className="mt-1 text-md text-ink">{t(`clubs.faq.${id}.a`)}</dd>
            </Card>
          ))}
        </dl>
          </div>
        </Disclosure>
      </div>
      <div className="max-w-prose">
        <Disclosure summary={t("clubs.notTitle")}>
          <div className="flex flex-col gap-3">
        <ul className="list-disc pl-6 text-md text-ink">
          {NOT.map((id) => (
            <li key={id}>{t(`clubs.not.${id}`)}</li>
          ))}
        </ul>
          </div>
        </Disclosure>
      </div>
      <div className="max-w-prose">
        <Disclosure summary={t("clubs.embedParamsTitle")}>
          <div className="flex flex-col gap-3">
        <p className="text-md text-ink">{t("clubs.embedParamsLead")}</p>
        <CodeBlock label={t("clubs.paramsCodeLabel")} className="border border-line">
          {`<iframe src="${absoluteUrl(t("clubs.embedParamsSrc"))}" title="${t("embed.paceTitle")}" width="100%" height="460" style="border:0"></iframe>`}
        </CodeBlock>
        <CodeBlock label={t("clubs.heightCodeLabel")} className="border border-line">
          {`window.addEventListener("message", (e) => {
  if (e.data && e.data.type === "wydolni:height") iframe.height = e.data.height;
});`}
        </CodeBlock>
          </div>
        </Disclosure>
      </div>
      <p className="max-w-prose text-sm text-muted">{t("clubs.more")}</p>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLdHtml(graph)} />
    </>
  );
}

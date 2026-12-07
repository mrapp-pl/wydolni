import Link from "next/link";
import type { ReactNode } from "react";
import { PACE_TABLE_DISTANCES, distanceInTimeSlug } from "@wydolni/core/pace-table";
import { readCityPages } from "@/lib/city-catalog-files";
import { RACE_TARGETS } from "@wydolni/core/race-targets";
import { tc, type ContentKey } from "@wydolni/ui-tokens/i18n/content";
import { t } from "@wydolni/ui-tokens/i18n";
import { Disclosure } from "@/components/ui/Disclosure";
import { Icon } from "@/components/ui/Icon";
import { ListLink } from "@/components/ui/ListLink";
import { CalcSearch } from "./CalcSearch";
import { CALC_CATEGORY } from "./categories";
import { CALCULATORS, calcPath, type CalcEntry } from "./registry";

/**
 * Pasek przełączania kalkulatorów: wszystkie osiem pod ręką, jedno kliknięcie zamiast powrotu do listy.
 * Na wąskim ekranie pasek przewija się w poziomie (strona nie). `basePath` = /kalkulatory albo /app/kalkulatory.
 */
export function CalcTabs({ basePath, current }: { basePath: string; current: CalcEntry["id"] }) {
  return (
    <nav aria-label={t("calc.index.tabsLabel")} className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0">
      <ul className="flex w-max gap-1.5 sm:w-auto sm:flex-wrap">
        {CALCULATORS.map((entry) => {
          const active = entry.id === current;
          return (
            <li key={entry.id}>
              <Link
                href={`${basePath}/${entry.slug}`}
                aria-current={active ? "page" : undefined}
                className={[
                  "flex min-h-9 items-center rounded-pill px-3 text-sm whitespace-nowrap transition-colors pointer-coarse:min-h-11",
                  active ? "bg-ink font-semibold text-bg" : "bg-lane font-medium text-ink hover:bg-line",
                ].join(" ")}
              >
                {t(`calc.tabs.${entry.id}`)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function CalcLinks({ items, basePath }: { items: readonly CalcEntry[]; basePath: string }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 wide:grid-cols-3">
      {items.map((entry) => (
        <li key={entry.id}>
          <ListLink href={`${basePath}/${entry.slug}`}>{t(`calc.calculators.${entry.id}.name`)}</ListLink>
        </li>
      ))}
    </ul>
  );
}

/** Karty „zacznij od celu”: pytanie → istniejąca tabela albo kalkulator. Adresy sprawdza test w CalcIndex.test.tsx. */
export const QUICK_START = [
  { href: `/tabela-tempa/${distanceInTimeSlug(45)}`, labelKey: "calc.index.quickTime45" },
  { href: "/tempo/polmaraton-2-00", labelKey: "calc.index.quickHalf200" },
  { href: "/tempo/maraton-4-00", labelKey: "calc.index.quickMarathon400" },
  { href: "/tabela-tempa/10-km", labelKey: "calc.index.quickTen" },
  { href: calcPath("predict"), labelKey: "calc.index.quickPredict" },
] as const;

/** Pytania-skróty nad listą kalkulatorów (strona publiczna): lista jest w HTML także bez JS. */
export function QuickStartCards() {
  return (
    <section aria-labelledby="quick-start" className="flex flex-col gap-3">
      <h2 id="quick-start" className="text-md font-semibold text-ink">
        {t("calc.index.quickTitle")}
      </h2>
      <p className="text-sm text-muted">{t("calc.index.quickLead")}</p>
      <ul className="grid gap-3 sm:grid-cols-2 wide:grid-cols-3">
        {QUICK_START.map((q) => (
          <li key={q.href}>
            <ListLink href={q.href}>{t(q.labelKey)}</ListLink>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Lista kalkulatorów w grupach z wyszukiwarką (strona publiczna): pełna lista jest w HTML także bez JS. */
export function CalcIndex({ basePath, beforeList, collapsible, byCategory }: { basePath: string; beforeList?: ReactNode; collapsible?: boolean; byCategory?: boolean }) {
  return (
    <CalcSearch
      basePath={basePath}
      beforeList={beforeList}
      collapsible={collapsible}
      items={CALCULATORS.map((c) => ({
        id: c.id,
        slug: c.slug,
        group: byCategory ? CALC_CATEGORY[c.id] : c.group,
        name: t(`calc.calculators.${c.id}.name`),
        description: t(`calc.calculators.${c.id}.description`),
      }))}
      labels={{
        label: t("calc.index.searchLabel"),
        placeholder: t("calc.index.searchPlaceholder"),
        empty: t("calc.index.searchEmpty"),
        report: t("calc.index.searchReport"),
        reportTitle: t("calc.index.searchReportTitle"),
        reportProblem: t("calc.index.searchReportProblem"),
        count: t("calc.index.searchCount"),
        groups: byCategory
          ? {
              paceTimes: t("calc.index.categoryPaceTimes"),
              goals: t("calc.index.categoryGoals"),
              adjustments: t("calc.index.categoryAdjustments"),
              raceDay: t("calc.index.categoryRaceDay"),
              training: t("calc.index.categoryTraining"),
              conditions: t("calc.index.categoryConditions"),
              gear: t("calc.index.categoryGear"),
              converters: t("calc.index.categoryConverters"),
            }
          : { training: t("calc.index.groupTraining"), nutrition: t("calc.index.groupNutrition") },
      }}
    />
  );
}

/** Link powrotny nad nagłówkiem strony (katalog jednostek). */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="-my-1 flex min-h-9 w-fit items-center gap-1 text-sm font-medium text-muted hover:text-ink pointer-coarse:min-h-11">
      <Icon name="arrowLeft" size={18} />
      {label}
    </Link>
  );
}

/** „Powiązane kalkulatory”: 2–3 linki z opisowym anchorem (nazwa kalkulatora) pod kalkulatorem. */
export function RelatedCalcs({ basePath, entry }: { basePath: string; entry: CalcEntry }) {
  const items = entry.related.map((id) => CALCULATORS.find((c) => c.id === id)).filter((c): c is CalcEntry => !!c);
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="related-calcs" className="flex flex-col gap-3">
      <h2 id="related-calcs" className="text-md font-semibold text-ink">
        {t("calc.common.related")}
      </h2>
      <CalcLinks items={items} basePath={basePath} />
    </section>
  );
}

const pill = "flex min-h-11 items-center rounded-pill bg-lane px-4 text-sm font-medium text-ink hover:bg-line";

/** „Tempo pod cel”: linki do wszystkich /tempo/* generowane z RACE_TARGETS + hub /tempo (lista kalkulatorów). */
export function TempoTargetsLinks() {
  return (
    <section aria-labelledby="tempo-targets" className="flex flex-col gap-2">
      <h2 id="tempo-targets" className="text-md font-semibold text-ink">
        {t("calc.index.targetsTitle")}
      </h2>
      <p className="text-sm text-muted">{t("calc.index.targetsLead")}</p>
      <ul className="flex flex-wrap gap-2">
        {RACE_TARGETS.map((r) => (
          <li key={r.slug}>
            <Link href={`/tempo/${r.slug}`} className={pill}>
              {tc(`calc.targets.items.${r.slug}.name` as ContentKey)}
            </Link>
          </li>
        ))}
        <li>
          <Link href="/tempo" className={pill}>
            {t("calc.index.targetsAll")}
          </Link>
        </li>
      </ul>
    </section>
  );
}

/** „Bieganie w Twoim mieście”: linki do /bieganie/<miasto> z CITY_PAGES (wcześniej strony tylko w sitemap). */
export function CityPagesLinks() {
  return (
    <section aria-labelledby="city-pages" className="flex flex-col gap-2">
      <h2 id="city-pages" className="text-md font-semibold text-ink">
        {t("calc.index.citiesTitle")}
      </h2>
      <p className="text-sm text-muted">{t("calc.index.citiesLead")}</p>
      <ul className="flex flex-wrap gap-2">
        {readCityPages().map((c) => (
          <li key={c.slug}>
            <Link href={`/bieganie/${c.slug}`} className={pill}>
              {c.name}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const PACE_TABLES_VISIBLE = 6;

function PillList({ items }: { items: readonly { slug: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((d) => (
        <li key={d.slug}>
          <Link href={`/tabela-tempa/${d.slug}`} className={pill}>
            {tc(`calc.paceTable.items.${d.slug}.name` as ContentKey)}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** „Tabele tempa”: linki do /tabela-tempa/<dystans> (tempo → czas mety) z huba /tempo i z /kalkulatory. */
export function PaceTablesLinks({ collapsed = false }: { collapsed?: boolean } = {}) {
  if (collapsed) {
    // One closed row instead of a chip wall; every link stays in the HTML.
    return (
      <section aria-labelledby="pace-tables" className="flex flex-col gap-2">
        <h2 id="pace-tables" className="text-md font-semibold text-ink">
          {tc("calc.paceTable.sectionTitle")}
        </h2>
        <Disclosure summary={t("calc.hub.showAll").replace("{n}", String(PACE_TABLE_DISTANCES.length))}>
          <p className="pb-3 text-sm text-muted">{tc("calc.paceTable.sectionLead")}</p>
          <PillList items={PACE_TABLE_DISTANCES} />
        </Disclosure>
      </section>
    );
  }
  return (
    <section aria-labelledby="pace-tables" className="flex flex-col gap-2">
      <h2 id="pace-tables" className="text-md font-semibold text-ink">
        {tc("calc.paceTable.sectionTitle")}
      </h2>
      <p className="text-sm text-muted">{tc("calc.paceTable.sectionLead")}</p>
      <PillList items={PACE_TABLE_DISTANCES.slice(0, PACE_TABLES_VISIBLE)} />
      {PACE_TABLE_DISTANCES.length > PACE_TABLES_VISIBLE ? (
        <Disclosure summary={t("calc.hub.showAll").replace("{n}", String(PACE_TABLE_DISTANCES.length))}>
          <PillList items={PACE_TABLE_DISTANCES.slice(PACE_TABLES_VISIBLE)} />
        </Disclosure>
      ) : null}
    </section>
  );
}

const FEATURED_PAGES = 3;

/**
 * „Powiązane strony” pod kalkulatorem: 3 najbliższe linki od razu (ten sam wiersz co „Powiązane kalkulatory”), reszta
 * pogrupowana pod jednym rozwinięciem (wszystkie linki zostają w HTML). `guides` — poradniki i hasła słownika
 * („Zobacz też”) wchodzą do tego samego rozwinięcia zamiast osobnego bloku.
 */
export function RelatedPages({
  extra = [],
  guides = [],
  allCalcs,
  allCalcsCount = 0,
}: {
  extra?: readonly { href: string; label: string }[];
  guides?: readonly { href: string; label: string }[];
  /** Every calculator by goal — shown inside the same single disclosure, after the page groups. */
  allCalcs?: ReactNode;
  allCalcsCount?: number;
}) {
  type Link_ = { href: string; label: string };
  const candidates: Link_[] = [
    ...extra,
    { href: "/tempo", label: t("calc.index.moreTargets") },
    { href: "/plan-na-cel", label: t("calc.index.morePlanGoal") },
    { href: "/poradniki/jak-zaczac-biegac", label: t("calc.index.moreStartGuide") },
    { href: "/narzedzia/tabliczka-tempa", label: t("calc.index.morePaceTable") },
  ];
  // Three rows in the same style as "Powiązane kalkulatory"; the rest stays in the one disclosure below (all links remain in the HTML).
  const featured = candidates.slice(0, FEATURED_PAGES);
  const shown = new Set(featured.map((l) => l.href));
  const groups: { key: string; label: string; links: Link_[] }[] = [
    {
      key: "plans",
      label: t("calc.index.groupPlans"),
      links: [
        { href: "/plany/5-km", label: t("calc.index.morePlan5k") },
        { href: "/plany/10-km", label: t("calc.index.morePlan10k") },
        { href: "/plany/polmaraton", label: t("calc.index.morePlanHm") },
        { href: "/plany/maraton", label: t("calc.index.morePlanMarathon") },
        { href: "/postanowienie", label: t("calc.index.moreResolution") },
      ],
    },
    { key: "start", label: t("calc.index.groupStart"), links: [...candidates.slice(FEATURED_PAGES), ...guides] },
    { key: "tools", label: t("calc.index.groupTools"), links: [{ href: "/narzedzia/marszobieg", label: t("calc.index.moreRunWalk") }] },
    {
      key: "reference",
      label: t("calc.index.groupReference"),
      links: [
        { href: "/katalog", label: t("calc.index.moreUnits") },
        { href: "/slownik", label: t("calc.index.moreGlossary") },
        { href: "/blog", label: t("calc.index.moreBlog") },
      ],
    },
  ]
    .map((g) => ({ ...g, links: g.links.filter((l) => !shown.has(l.href)) }))
    .filter((g) => g.links.length > 0);
  const hidden = groups.reduce((n, g) => n + g.links.length, 0) + (allCalcs ? allCalcsCount : 0);
  return (
    <section aria-labelledby="related-pages" className="flex flex-col gap-3">
      <h2 id="related-pages" className="text-md font-semibold text-ink">
        {t("calc.index.moreTitle")}
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2 wide:grid-cols-3">
        {featured.map((l) => (
          <li key={l.href}>
            <ListLink href={l.href}>{l.label}</ListLink>
          </li>
        ))}
      </ul>
      {hidden > 0 ? (
        <Disclosure summary={t("calc.index.moreShowAll").replace("{n}", String(hidden))}>
          <div className="flex flex-col gap-4">
            {groups.map((g) => (
              <div key={g.key} className="flex flex-col gap-2">
                <p className="text-sm font-semibold text-muted">{g.label}</p>
                <ul className="flex flex-wrap gap-2">
                  {g.links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} className={pill}>
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {allCalcs ? (
              <div className="flex flex-col gap-3">
                <p className="text-sm font-semibold text-ink">{t("calc.hub.allTitle")}</p>
                {allCalcs}
              </div>
            ) : null}
          </div>
        </Disclosure>
      ) : null}
    </section>
  );
}

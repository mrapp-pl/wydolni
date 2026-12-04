"use client";

import Link from "next/link";
import { useState } from "react";
import { ALL_PHASES, LEVELS, getUnit, unitsFor, type Level, type Phase, type UnitCategory } from "@wydolni/core/catalog";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { CardGrid, CardGridItem } from "@/components/ui/CardGrid";
import { ContentCard } from "@/components/ui/ContentCard";
import { CARD_SURFACE } from "@/components/ui/Card";
import { CardGrid, CardGridItem } from "@/components/ui/CardGrid";
import { ContentCard } from "@/components/ui/ContentCard";
import { Disclosure } from "@/components/ui/Disclosure";
import { H2_CLASS } from "@/components/ui/layout";
import { Icon } from "@/components/ui/Icon";
import { Segmented } from "./fields";
import { CATEGORY_ORDER, FEATURED_UNIT_CODES, unitPath } from "./catalog";

type All = "all";

/** Lista jednostek z filtrami (kategoria, faza, poziom). Pełna lista jest w HTML od razu — filtry działają w przeglądarce. */
export function CatalogBrowser() {
  const [category, setCategory] = useState<UnitCategory | All>("all");
  const [phase, setPhase] = useState<Phase | All>("all");
  const [level, setLevel] = useState<Level | All>("all");

  const units = unitsFor({
    category: category === "all" ? undefined : category,
    phase: phase === "all" ? undefined : phase,
    level: level === "all" ? undefined : level,
  });
  const filtered = category !== "all" || phase !== "all" || level !== "all";
  const activeCount = [category, phase, level].filter((v) => v !== "all").length;
  const all = t("calc.catalog.all");

  return (
    <div className="flex flex-col gap-4">
      <Disclosure
        summary={
          <>
            {t("calc.catalog.filters")}
            {activeCount > 0 ? <span className="font-normal text-muted"> · {t("calc.catalog.filtersActive", { count: activeCount })}</span> : null}
          </>
        }
      >
      <section aria-label={t("calc.catalog.filters")} className="flex flex-col gap-4">
        <Segmented
          label={t("calc.catalog.category")}
          value={category}
          onChange={setCategory}
          options={[{ value: "all" as const, label: all }, ...CATEGORY_ORDER.map((c) => ({ value: c, label: `${c} · ${t(`calc.catalog.categoryNames.${c}`)}` }))]}
        />
        <div className="flex flex-col gap-4">
          <Segmented
            label={t("calc.catalog.phase")}
            value={phase}
            onChange={setPhase}
            options={[{ value: "all" as const, label: all }, ...ALL_PHASES.map((p) => ({ value: p, label: `${p} · ${t(`calc.catalog.phaseNames.${p}`)}` }))]}
          />
          <Segmented
            label={t("calc.catalog.level")}
            value={level}
            onChange={setLevel}
            options={[{ value: "all" as const, label: all }, ...LEVELS.map((l) => ({ value: l, label: l }))]}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-md text-muted" aria-live="polite">
            {tp("calc.catalog.count", units.length)}
          </p>
          {filtered ? (
            <Button
              variant="ghost"
              onClick={() => {
                setCategory("all");
                setPhase("all");
                setLevel("all");
              }}
            >
              {t("calc.catalog.reset")}
            </Button>
          ) : null}
        </div>
      </section>
      </Disclosure>

      {!filtered ? <FeaturedUnits /> : null}

      {units.length === 0 ? (
        <p className="py-8 text-center text-md text-muted">{t("calc.catalog.empty")}</p>
      ) : (
        filtered ? (
          <UnitList units={units} />
        ) : (
          <div className="flex flex-col gap-3">
            {CATEGORY_ORDER.map((c, i) => {
              const group = units.filter((u) => u.category === c);
              return (
                <Disclosure
                  key={c}
                  defaultOpen={i === 0}
                  summary={
                    <>
                      {c} · {t(`calc.catalog.categoryNames.${c}`)} <span className="font-normal text-muted">({group.length})</span>
                    </>
                  }
                >
                  <UnitList units={group} />
                </Disclosure>
              );
            })}
          </div>
        )
      )}
    </div>
  );
}

/** "Start here": one representative unit per category; the full list stays below in the category groups. */
function FeaturedUnits() {
  const featured = FEATURED_UNIT_CODES.flatMap((code) => getUnit(code) ?? []);
  return (
    <section aria-labelledby="catalog-featured" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="catalog-featured" className={H2_CLASS}>
          {t("calc.catalog.featuredTitle")}
        </h2>
        <p className="text-sm text-muted">{t("calc.catalog.featuredLead")}</p>
      </div>
      <CardGrid aria-label={t("calc.catalog.featuredTitle")}>
        {featured.map((unit) => (
          <CardGridItem key={unit.code}>
            <ContentCard
              href={unitPath(unit.code)}
              title={`${unit.code} · ${unit.name}`}
              meta={t(`calc.catalog.categoryNames.${unit.category}`)}
              variant="row"
            />
          </CardGridItem>
        ))}
      </CardGrid>
    </section>
  );
}

function UnitList({ units }: { units: ReturnType<typeof unitsFor> }) {
  return (
        <ul className={`${CARD_SURFACE} overflow-hidden`}>
          {units.map((unit) => (
            <li key={unit.code} className="border-t border-line first:border-t-0">
              <Link href={unitPath(unit.code)} className="flex min-h-12 pointer-coarse:min-h-14 items-center gap-4 px-4 py-3 hover:bg-zebra">
                <span className="w-10 shrink-0 font-numeric text-lg font-semibold text-ink">{unit.code}</span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-md font-medium text-ink [overflow-wrap:anywhere]">{unit.name}</span>
                  <span className="text-sm text-muted">
                    {t(`calc.catalog.categoryNames.${unit.category}`)} · {unit.intensity} · {unit.phases.join(", ")} ·{" "}
                    {t("calc.catalog.levels")} {unit.levels.join(", ")}
                  </span>
                </span>
                <Icon name="chevronRight" size={18} className="shrink-0 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
  );
}

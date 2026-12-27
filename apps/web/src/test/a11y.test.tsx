import { HeroSentence } from "@/components/site/HeroSentence";
import type { ReactElement } from "react";
import type { ActivityRow } from "@wydolni/data/activities";
import type { PlanDayRow } from "@wydolni/data/plan";
import { describe, expect, it } from "vitest";
import { ResultHero, ResultList, ResultTable } from "@/components/calc/results";
import { PlanSessionLine } from "@/components/journal/PlanSessionLine";
import { RpePicker } from "@/components/journal/RpePicker";
import { YearStats } from "@/components/journal/YearStats";
import { yearReview } from "@wydolni/core/year-review";
import { CityFileBuilder } from "@/components/site/CityFileBuilder";
import { RaceFileBuilder } from "@/components/site/RaceFileBuilder";
import { NotFoundContent } from "@/components/site/NotFoundContent";
import { Button, ButtonLink } from "@/components/ui/Button";
import { CardGrid, CardGridItem } from "@/components/ui/CardGrid";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { CategoryChips } from "@/components/ui/CategoryChips";
import { ContentCard } from "@/components/ui/ContentCard";
import { Disclosure } from "@/components/ui/Disclosure";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { ErrorSummary } from "@/components/ui/FormErrors";
import { PageHeader } from "@/components/ui/PageHeader";
import { pickMessages } from "@wydolni/ui-tokens/i18n/scoped";
import { seriousViolations } from "./axe";
import { CommentText } from "@/components/journal/ActivityComments";
import { CoachNote } from "@/components/plan/CoachNote";
import { ZoneHistory } from "@/components/plan/ZoneHistory";
import { ScopeChecklist } from "@/components/coach-invite/parts";
import { ALL_COACH_SCOPE_GROUPS } from "@wydolni/core/coach-invite";
import type { ZonesRow } from "@wydolni/data/profile";
import type { Athlete } from "@/components/plan/data";
import { DayForm } from "@/components/plan/DayForm";

// Automatyczna kontrola dostępności (axe-core): nowy komponent dopisz do tej listy — zob. apps/web/AGENTS.md.
const COACH_ZONES: ZonesRow = {
  id: "z1", created_at: "2026-12-14T10:00:00.000Z", updated_at: "2026-12-14T10:00:00.000Z", user_id: "a", created_by: "c", valid_from: "2026-12-10", source: "lab_test",
  hr_max: 188, hr_rest: null, lthr: null, lt1_hr: 152, lt2_hr: 172, lt1_pace_s_per_km: null, lt2_pace_s_per_km: 230, threshold_power: null, hr_zones: null, pace_zones: null, note: null, race_result_id: null,
};

const PLANNED = { id: "p", day: "2026-12-07", title: "Bieg spokojny", planned_distance_m: 8000, planned_duration_s: null, race_id: null, catalog_unit_id: null } as PlanDayRow;

const CASES: [string, ReactElement][] = [
  ["RaceFileBuilder (formularz pliku startu)", <RaceFileBuilder key="rfb" messages={pickMessages(["help.builder", "common.required", "common.newTab", "common.fixFields"])} />],
  ["CityFileBuilder (formularz pliku miasta)", <CityFileBuilder key="cfb" messages={pickMessages(["help.cityBuilder", "common.required", "common.newTab", "common.fixFields"])} />],
  ["Field (pole z etykietą)", <Field key="f" label="Dystans (km)" hint="np. 10" />],
  ["Field (pole z błędem)", <Field key="fe" label="Dystans (km)" error="Podaj liczbę" />],
  ["ErrorSummary", <ErrorSummary key="es" count={2} />],
  ["CommentText (komentarz z linkiem)", <CommentText key="ct" body="Zobacz https://youtu.be/abc123 i daj znać." />],
  ["CoachNote (notatka trenera)", <CoachNote key="cn" text="Pierwsze 3 km spokojnie." />],
  ["ZoneHistory (wersja stref od trenera)", <ZoneHistory key="zh" history={[COACH_ZONES]} current={COACH_ZONES} onRemove={async () => undefined} />],
  ["ScopeChecklist (zakres i osobna pozycja wpisywania stref)", <ScopeChecklist key="sc" legend="Zakres" hint="Odznacz, czego trener ma nie widzieć." groups={ALL_COACH_SCOPE_GROUPS} selected={["plan"]} onChange={() => undefined} />],
  ["DayForm (trening, wersja sportowca)", <DayForm key="df" onSave={async () => "saved"} onCancel={() => {}} />],
  [
    "DayForm (trening, wersja trenera)",
    <DayForm
      key="dfc"
      isNew
      initial={{ day: "2026-12-22" }}
      coach={{ today: "2026-12-22", zonesShared: true, athlete: { level: "B", zones: { t10k: 270, hr: null } } as unknown as Athlete }}
      onSave={async () => "saved"}
      onCancel={() => {}}
    />,
  ],
  [
    "YearStats (year in numbers with links to runs)",
    <YearStats
      key="ys"
      review={yearReview([{ id: "a", date: "2026-05-10", run: true, distanceKm: 30, durationS: 9900, elevationGainM: 175, source: "manual" }], 2026)}
    />,
  ],
  ["Button i ButtonLink", <div key="b"><Button>Policz</Button><ButtonLink href="/">Wróć</ButtonLink></div>],
  ["PageHeader", <PageHeader key="ph" title="Kalkulator tempa" lead="Policz tempo z czasu i dystansu." />],
  [
    "ContentCard w CardGrid + CategoryChips",
    <div key="cc">
      <CategoryChips label="Kategorie" chips={[{ id: "start", label: "Start", count: 1 }]} />
      <CardGrid aria-label="Poradniki">
        <CardGridItem>
          <ContentCard href="/poradniki/x" title="Jak zacząć" description="Krótko" meta="5 min" variant="thumb" />
        </CardGridItem>
      </CardGrid>
    </div>,
  ],
  [
    "Breadcrumbs i Disclosure",
    <div key="bd">
      <Breadcrumbs label="Okruszki" crumbs={[{ name: "Wydolni", path: "/" }, { name: "Poradniki", path: "/poradniki" }, { name: "Start", path: "/poradniki/start" }]} />
      <Disclosure summary="Jak liczymy">Metodyka</Disclosure>
    </div>,
  ],
  ["EmptyState", <EmptyState key="em" icon="journal" text="Tu pojawią się Twoje treningi." />],
  ["HeroSentence (strona główna)", <HeroSentence key="hs" texts={{ title: "Policz w pół minuty", distance: "Dystans (km)", time: "Czas", pace: "/km", marathon: "Maraton", invalidDistance: "Wpisz dystans", invalidTime: "Wpisz czas" }} />],
  ["ResultHero i ResultList", <div key="rh"><ResultHero label="Tempo" value="5:00" unit="min/km" /><ResultList items={[{ label: "10 km", value: "50:00" }]} /></div>],
  [
    "ResultTable (tabela tempa)",
    <ResultTable
      key="rt"
      caption="Tempo na dystansach"
      columns={[{ label: "Dystans" }, { label: "Czas", numeric: true }]}
      rows={[["5 km", "25:00"], ["10 km", "50:00"]]}
    />,
  ],
  [
    "PlanSessionLine (pytanie o trening z planu)",
    <PlanSessionLine
      key="psl"
      activity={{ id: "a", sport: "run", source: "manual", local_date: "2026-12-08" } as ActivityRow}
      plan={{ linked: null, session: null, guess: { row: PLANNED, dayShift: -1 }, obvious: false, ask: PLANNED, choices: [PLANNED] }}
      onLink={async () => undefined}
      onDismiss={() => undefined}
    />,
  ],
  ["RpePicker (ocena wysiłku, fieldset + przełączniki)", <RpePicker key="rpe" value={6} onChange={() => undefined} />],
  ["NotFoundContent (404)", <NotFoundContent key="nf" />],
];

describe("dostępność (axe-core): 0 naruszeń serious/critical", () => {
  it.each(CASES)("%s", async (_name, element) => {
    expect(await seriousViolations(element)).toEqual([]);
  });
});

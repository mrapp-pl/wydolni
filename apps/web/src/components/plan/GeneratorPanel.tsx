"use client";

import { useState } from "react";
import type { Level } from "@wydolni/core/catalog";
import { blockLink, parseBlockHash } from "@wydolni/core/block-link";
import { blockPeakKm, generateBlock, MIN_BASE_KM, type GeneratedBlock } from "@wydolni/core/generator";
import { dayHrLimit, formatKm, formatWorkKm } from "@wydolni/core/plan-week";
import type { PlanDayInput } from "@wydolni/data/plan";
import { raceKm, type RaceRow } from "@wydolni/data/races";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { type Athlete, repos } from "./data";
import { dayMonth, parseDecimal } from "./format";
import { Badge, Checkbox, Segmented, SectionTitle, Select } from "./ui";
import { Notice } from "@/components/ui/Notice";

function blockToDays(block: GeneratedBlock, athlete: Athlete, raceId: string): PlanDayInput[] {
  return block.days.map((d) => ({
    day: d.date,
    unit: d.kind === "race" ? null : (d.unit ?? null),
    title: d.title,
    description: d.description,
    distanceKm: d.distanceKm,
    intensity: formatWorkKm(d.workKm) || null,
    hrLimit: d.kind === "race" ? null : dayHrLimit(d.unit, athlete.zones.hr?.zones),
    phase: d.phase,
    raceId: d.kind === "race" ? (d.raceId ?? raceId) : null,
  }));
}

export { blockLink };

/** „Zaplanuj blok pod start”: podgląd tygodni (faza, km, naruszenia) i zapis do planu. */
export function GeneratorPanel({
  athlete,
  races,
  today,
  onSaved,
}: {
  athlete: Athlete;
  races: RaceRow[];
  today: string;
  onSaved: (start: string) => void;
}) {
  const targets = races.filter((r) => r.race_date > today && r.status === "planned");
  // Link „Zaplanuj blok” z karty startu: /app/plan#blok-<id startu> otwiera generator od razu, z tym startem.
  // Panel montuje się dopiero po wczytaniu danych w przeglądarce, więc odczyt adresu nie psuje hydratacji.
  const linked = typeof window !== "undefined" ? parseBlockHash(window.location.hash) : null;
  const defaultRace = targets.find((r) => r.id === linked) ?? targets.find((r) => r.priority === "A") ?? targets[0];
  const [open, setOpen] = useState(linked !== null);
  const [raceId, setRaceId] = useState(defaultRace?.id ?? "");
  const [baseKm, setBaseKm] = useState("");
  const [days, setDays] = useState<"4" | "5" | "6">("5");
  const [level, setLevel] = useState<Level>(athlete.level);
  const [calmer, setCalmer] = useState(false);
  const [saved, setSaved] = useState<{ added: number; coachKept: number } | null>(null);

  const race = targets.find((r) => r.id === raceId) ?? defaultRace;
  const base = parseDecimal(baseKm);
  const baseOk = base !== null && base >= MIN_BASE_KM && base <= 150;
  const block =
    race && baseOk
      ? generateBlock({
          race: { date: race.race_date, distanceKm: raceKm(race), name: race.name, priority: race.priority, id: race.id },
          today,
          level,
          baseWeeklyKm: base,
          daysPerWeek: Number(days) as 4 | 5 | 6,
          ...(calmer ? { calmer: true } : {}),
          ...(athlete.zones.t10k ? { t10k: athlete.zones.t10k } : {}),
          otherRaces: targets
            .filter((r) => r.id !== race.id)
            .map((r) => ({ date: r.race_date, distanceKm: raceKm(r), name: r.name, priority: r.priority, id: r.id })),
        })
      : null;
  const otherInBlock = block ? targets.some((r) => r.id !== race?.id && r.race_date >= block.start && r.race_date < block.raceDate) : false;

  async function save() {
    if (!block || !race || block.days.length === 0) return;
    const res = await repos().plan.replacePlanned(block.start, block.end, blockToDays(block, athlete, race.id));
    setSaved(res);
    setOpen(false);
    onSaved(block.start);
  }

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>{t("plan.generator.open")}</Button>
        {saved !== null ? (
          <p className="text-md text-ok" role="status">
            {tp("plan.generator.saved", saved.added)}
            {saved.coachKept > 0 ? ` ${tp("plan.generator.coachKept", saved.coachKept)}` : null}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <Card className="flex flex-col gap-4">
      <SectionTitle
        action={
          <Button variant="ghost" onClick={() => setOpen(false)}>
            {t("plan.generator.close")}
          </Button>
        }
      >
        {t("plan.generator.title")}
      </SectionTitle>
      <p className="max-w-prose text-md text-muted">{t("plan.generator.lead")}</p>

      {targets.length === 0 ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-md text-ink">{t("plan.generator.noRaces")}</p>
          <ButtonLink href="/app/starty" variant="secondary">
            {t("plan.generator.addRace")}
          </ButtonLink>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label={t("plan.generator.race")} value={race?.id ?? ""} onChange={(e) => setRaceId(e.target.value)}>
              {targets.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.priority} · {r.name} · {dayMonth(r.race_date)} {r.race_date.slice(0, 4)}
                </option>
              ))}
            </Select>
            <Field
              label={t("plan.generator.baseKm")}
              hint={t("plan.generator.baseKmHint")}
              inputMode="decimal"
              numeric
              value={baseKm}
              onChange={(e) => setBaseKm(e.target.value)}
              error={baseKm !== "" && !baseOk ? t("plan.generator.baseKmError", { min: MIN_BASE_KM }) : undefined}
            />
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium text-ink">{t("plan.generator.days")}</span>
              <Segmented
                label={t("plan.generator.days")}
                value={days}
                options={[
                  { value: "4", label: "4" },
                  { value: "5", label: "5" },
                  { value: "6", label: "6" },
                ]}
                onChange={setDays}
              />
            </div>
            <Select label={t("plan.generator.level")} value={level} onChange={(e) => setLevel(e.target.value as Level)}>
              <option value="A">{t("plan.profile.levelA")}</option>
              <option value="B">{t("plan.profile.levelB")}</option>
              <option value="C">{t("plan.profile.levelC")}</option>
            </Select>
            <div className="flex flex-col gap-1 sm:col-span-2">
              <Checkbox label={t("plan.generator.calmer")} checked={calmer} onChange={(e) => setCalmer(e.target.checked)} aria-describedby="calmer-hint" />
              <p id="calmer-hint" className="text-sm text-muted">
                {t("plan.generator.calmerHint")}
              </p>
            </div>
          </div>

          {block ? (
            block.weeks.length === 0 ? (
              <Notice tone="warn">{t("plan.generator.tooClose")}</Notice>
            ) : (
              <div className="flex flex-col gap-3">
                <h3 className="text-md font-semibold text-ink">
                  {t("plan.generator.preview")}: {tp("plan.generator.weeks", block.weeks.length)} ·{" "}
                  {t("plan.generator.starts", { date: dayMonth(block.start) })} ·{" "}
                  {t("plan.generator.peak", { km: formatKm(blockPeakKm(block.weeks)) })}
                </h3>
                <ol className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
                  {block.weeks.map((w) => (
                    <li key={w.index} className="flex flex-col gap-1 rounded-control border border-line px-2 py-2">
                      <span className="text-sm text-muted">
                        {w.index}. {dayMonth(w.monday)}
                      </span>
                      <Badge className="self-start" tone={w.phase === "R" ? "ok" : w.phase === "S" ? "accent" : w.phase === "T" ? "warn" : "neutral"}>
                        {w.phase}
                      </Badge>
                      <span className="font-numeric text-md font-semibold text-ink">{formatKm(w.volumeKm)} km</span>
                    </li>
                  ))}
                </ol>
                <p className="text-sm text-muted">
                  {(["B", "B+", "S", "T", "R"] as const).map((p) => `${p} — ${t(`plan.phase.${p}` as MessageKey)}`).join(" · ")}
                </p>
                {otherInBlock ? <p className="text-md text-ink">{t("plan.generator.otherRaces")}</p> : null}
                {block.violations.length === 0 ? (
                  <p className="text-md text-ok">{t("plan.generator.noViolations")}</p>
                ) : (
                  <Notice title={t("plan.week.violations")} tone="warn">
                    <ul className="flex list-disc flex-col gap-1 pl-5">
                      {block.violations.map((v, i) => (
                        <li key={i}>{v.message}</li>
                      ))}
                    </ul>
                  </Notice>
                )}
                <p className="text-sm text-muted">
                  {t("plan.generator.replaceNote", {
                    from: dayMonth(block.start),
                    to: dayMonth(block.end),
                  })}
                </p>
                <div>
                  <Button onClick={save}>{t("plan.generator.save")}</Button>
                </div>
              </div>
            )
          ) : null}
        </>
      )}
    </Card>
  );
}

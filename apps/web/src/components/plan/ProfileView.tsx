"use client";

import { useState } from "react";
import { isAllowedBirthYear, isAllowedHeightCm } from "@wydolni/core/athlete";
import type { Level } from "@wydolni/core/catalog";
import type { T10kSource } from "@wydolni/core/paces";
import { trainingLevel } from "@wydolni/core/rules";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { readHrReportLimits } from "@wydolni/core/zones";
import type { ProfileRow, StoredPaceZones, ZonesRow } from "@wydolni/data/profile";
import { readPaceZones } from "@wydolni/data/profile";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { useSave } from "@/components/ui/useSave";
import { loadAthlete, repos, useLocalData } from "./data";
import { dayMonth, parseDecimal, parseIntOrNull, parseTime } from "./format";
import { labFormFromZones, labFormToZonesInput } from "./lab-form";
import { LabFields, LabPreview } from "./LabFields";
import { Badge, Checkbox, Loading, SectionTitle, Select } from "./ui";
import { formatDecimalTrim } from "@wydolni/core/calculators";

export function ProfileView() {
  const { data, today, error, reload } = useLocalData(async (day) => {
    const athlete = await loadAthlete(day);
    return { ...athlete, history: await repos().profile.history() };
  });
  if (!data || !today) return <Loading text={t("common.loading")} error={error} onRetry={reload} skeleton="form" />;
  return (
    <>
      <BasicsForm key={data.profile ? "saved" : "new"} profile={data.profile} today={today} onSaved={reload} />
      <ZonesForm key={data.zonesRow?.id ?? "none"} current={data.zonesRow} today={today} onSaved={reload} />
      <ZoneHistory history={data.history} current={data.zonesRow} />
    </>
  );
}

// --- podstawowe dane ------------------------------------------------------------------

export function BasicsForm({ profile, today, onSaved }: { profile: ProfileRow | null; today: string; onSaved: () => void }) {
  const year = Number(today.slice(0, 4));
  const [birthYear, setBirthYear] = useState(profile?.birth_year ? String(profile.birth_year) : "");
  const [height, setHeight] = useState(profile?.height_cm ? String(profile.height_cm) : "");
  const [confirmed, setConfirmed] = useState(Boolean(profile?.age_confirmed_at));
  // Nowy profil: bez domyślnego poziomu — wybór musi być świadomy (B to cięższy plan niż A).
  const [level, setLevel] = useState<Level | "">(profile?.level ?? "");
  const [months, setMonths] = useState("");
  const [weeklyKm, setWeeklyKm] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [saved, setSaved] = useState(false);
  const saving = useSave();
  const edit = <T,>(set: (value: T) => void) => (value: T) => {
    setSaved(false);
    set(value);
  };

  const by = parseIntOrNull(birthYear);
  const yearError = submitted && (by === null || !isAllowedBirthYear(by, year)) ? t("plan.profile.birthYearError") : undefined;
  // Wzrost nieobowiązkowy: puste pole = brak (żywienie bierze wtedy wartość z „Dane do wyliczeń”).
  const heightCm = parseIntOrNull(height);
  const heightOk = height.trim() === "" || (heightCm !== null && isAllowedHeightCm(heightCm));
  const heightError = (submitted || height.trim().length >= 3) && !heightOk ? t("plan.profile.heightError") : undefined;
  const levelError = submitted && level === "" ? t("plan.profile.levelError") : undefined;
  const confirmError = submitted && !confirmed ? t("plan.profile.ageConfirmError") : undefined;
  const m = parseIntOrNull(months);
  const km = parseDecimal(weeklyKm);
  const suggestion = m !== null && km !== null ? trainingLevel({ monthsRunning: m, weeklyKm: km }) : null;

  async function save() {
    setSubmitted(true);
    setSaved(false);
    if (by === null || !isAllowedBirthYear(by, year) || !confirmed || !heightOk || level === "") return;
    const ok = await saving.run(() =>
      repos().profile.save({ birthYear: by, level, heightCm: height.trim() === "" ? null : heightCm, ageConfirmed: true }),
    );
    if (!ok) return;
    setSaved(true);
    onSaved();
  }

  return (
    <Card className="flex flex-col gap-4">
      <SectionTitle>{t("plan.profile.basics")}</SectionTitle>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={t("plan.profile.birthYear")}
          inputMode="numeric"
          numeric
          value={birthYear}
          onChange={(e) => edit(setBirthYear)(e.target.value)}
          error={yearError}
          autoComplete="bday-year"
        />
        <Field
          label={t("plan.profile.height")}
          hint={t("plan.profile.heightHint")}
          inputMode="numeric"
          numeric
          value={height}
          onChange={(e) => edit(setHeight)(e.target.value)}
          error={heightError}
        />
        <Select
          label={t("plan.profile.level")}
          hint={t("plan.profile.levelHint")}
          value={level}
          error={levelError}
          onChange={(e) => edit(setLevel)(e.target.value as Level | "")}
        >
          {level === "" ? <option value="">{t("plan.profile.levelPlaceholder")}</option> : null}
          <option value="A">{t("plan.profile.levelA")}</option>
          <option value="B">{t("plan.profile.levelB")}</option>
          <option value="C">{t("plan.profile.levelC")}</option>
        </Select>
      </div>
      <Checkbox label={t("plan.profile.ageConfirm")} checked={confirmed} onChange={(e) => edit(setConfirmed)(e.target.checked)} error={confirmError} />
      <details className="rounded-control border border-line px-4 py-2">
        <summary className="min-h-10 pointer-coarse:min-h-11 cursor-pointer content-center text-md font-medium text-ink">{t("plan.profile.suggest")}</summary>
        <div className="grid gap-4 pt-2 pb-2 sm:grid-cols-2">
          <Field label={t("plan.profile.monthsRunning")} inputMode="numeric" numeric value={months} onChange={(e) => setMonths(e.target.value)} />
          <Field label={t("plan.profile.weeklyKm")} inputMode="decimal" numeric value={weeklyKm} onChange={(e) => setWeeklyKm(e.target.value)} />
        </div>
        {suggestion ? (
          <div className="flex flex-wrap items-center gap-3 pb-2">
            <p className="text-md text-ink">
              {t("plan.profile.levelHelper", { months: m ?? 0, km: weeklyKm, level: suggestion })}
            </p>
            <Button variant="secondary" onClick={() => edit(setLevel)(suggestion)}>
              {t("plan.profile.useSuggestion", { level: suggestion })}
            </Button>
          </div>
        ) : null}
      </details>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={save} disabled={saving.busy}>
          {t("plan.profile.save")}
        </Button>
        {saving.error ? (
          <p className="text-md text-bad" role="alert">
            {t("common.saveError")}
          </p>
        ) : null}
        {saved ? (
          <p className="text-md text-ok" role="status">
            {t("plan.profile.saved")}
          </p>
        ) : null}
      </div>
    </Card>
  );
}

// --- strefy -----------------------------------------------------------------------------

type BasisKind = T10kSource["kind"] | "none";

export function ZonesForm({ current, today, onSaved }: { current: ZonesRow | null; today: string; onSaved: () => void }) {
  const stored = readPaceZones(current?.pace_zones);
  const b = stored.basis;
  const [kind, setKind] = useState<BasisKind>(b?.kind ?? "none");
  const [time, setTime] = useState(b && b.kind !== "test30" ? formatDuration(b.timeSeconds) : "");
  const [distance, setDistance] = useState(b?.kind === "test30" ? formatDecimalTrim(b.distanceKm, 3) : "");
  const [beginner, setBeginner] = useState(b?.kind === "test30" ? Boolean(b.beginner) : false);
  const [lab, setLab] = useState(() => labFormFromZones(current, today));
  const [submitted, setSubmitted] = useState(false);
  const [saved, setSaved] = useState(false);
  const saving = useSave();
  const edit = <T,>(set: (value: T) => void) => (value: T) => {
    setSaved(false);
    set(value);
  };

  const timeS = parseTime(time);
  const distKm = parseDecimal(distance);
  const basis: T10kSource | null =
    kind === "none"
      ? null
      : kind === "test30"
        ? distKm && distKm > 0
          ? { kind: "test30", distanceKm: distKm, ...(beginner ? { beginner: true } : {}) }
          : null
        : timeS
          ? { kind, timeSeconds: timeS }
          : null;
  // Bez nowego wyniku zostaje T10K z poprzedniej wersji (np. przyjętej po starcie na nietypowym dystansie).
  const pace: StoredPaceZones = { basis, t10k: kind === "none" ? stored.t10k : null };

  const errors = {
    time: kind !== "none" && kind !== "test30" && (time.trim() !== "" || submitted) && !timeS ? t("plan.profile.basisTimeError") : undefined,
    distance: kind === "test30" && (distance.trim() !== "" || submitted) && !distKm ? t("plan.profile.basisDistanceError") : undefined,
  };

  async function save() {
    setSubmitted(true);
    setSaved(false);
    const input = kind === "none" || basis !== null ? labFormToZonesInput(lab, current, pace) : null;
    if (!input) return;
    const ok = await saving.run(() => repos().profile.addVersion(input));
    if (!ok) return;
    setSaved(true);
    onSaved();
  }

  return (
    <Card className="flex flex-col gap-4">
      <SectionTitle>{t("plan.profile.zones")}</SectionTitle>
      <p className="max-w-prose text-md text-muted">{t("plan.profile.zonesLead")}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label={t("plan.profile.basisKind")} value={kind} onChange={(e) => edit(setKind)(e.target.value as BasisKind)}>
          <option value="10k">{t("plan.profile.basis10k")}</option>
          <option value="5k">{t("plan.profile.basis5k")}</option>
          <option value="hm">{t("plan.profile.basisHm")}</option>
          <option value="test30">{t("plan.profile.basisTest30")}</option>
          <option value="none">{t("plan.profile.basisNone")}</option>
        </Select>
        {kind === "test30" ? (
          <Field
            label={t("plan.profile.basisDistance")}
            inputMode="decimal"
            numeric
            value={distance}
            onChange={(e) => edit(setDistance)(e.target.value)}
            error={errors.distance}
          />
        ) : kind !== "none" ? (
          <Field
            label={t("plan.profile.basisTime")}
            hint={t("plan.profile.basisTimeHint")}
            numeric
            value={time}
            onChange={(e) => edit(setTime)(e.target.value)}
            error={errors.time}
          />
        ) : null}
      </div>
      {kind === "test30" ? <Checkbox label={t("plan.profile.beginner")} checked={beginner} onChange={(e) => edit(setBeginner)(e.target.checked)} /> : null}
      <LabFields form={lab} onChange={edit(setLab)} current={current} submitted={submitted} />
      <LabPreview form={lab} pace={pace} />

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={save} disabled={saving.busy}>
          {t("plan.profile.saveZones")}
        </Button>
        {saving.error ? (
          <p className="text-md text-bad" role="alert">
            {t("common.saveError")}
          </p>
        ) : null}
        {saved ? (
          <p className="text-md text-ok" role="status">
            {t("plan.profile.zonesSaved")}
          </p>
        ) : null}
      </div>
    </Card>
  );
}

// --- historia -----------------------------------------------------------------------------

function ZoneHistory({ history, current }: { history: ZonesRow[]; current: ZonesRow | null }) {
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("plan.profile.history")}</SectionTitle>
      {history.length === 0 ? (
        <EmptyState icon="clock" text={t("plan.profile.historyEmpty")} />
      ) : (
        <ul className="flex flex-col">
          {history.map((row) => {
            const pace = readPaceZones(row.pace_zones);
            const limits = readHrReportLimits(row.hr_zones);
            const parts = [
              pace.t10k ? `T10K ${formatPace(pace.t10k)}` : null,
              row.hr_max ? `HRmax ${row.hr_max}` : null,
              row.lthr ? `LTHR ${row.lthr}` : null,
              row.lt1_hr && row.lt2_hr ? `LT1/LT2 ${row.lt1_hr}/${row.lt2_hr}` : null,
              limits ? t("plan.profile.report.history", { limits: limits.join("/") }) : null,
            ].filter(Boolean);
            return (
              <li key={row.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line py-3 last:border-0">
                <span className="font-numeric font-semibold text-ink">
                  {dayMonth(row.valid_from)} {row.valid_from.slice(0, 4)}
                </span>
                <Badge>{t(`plan.profile.source.${row.source}` as MessageKey)}</Badge>
                {current?.id === row.id ? <Badge tone="ok">{t("plan.profile.current")}</Badge> : null}
                <span className="font-numeric text-md text-muted">{parts.join(" · ")}</span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

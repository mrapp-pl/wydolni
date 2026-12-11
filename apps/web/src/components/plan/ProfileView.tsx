"use client";

import { useState } from "react";
import { athleteZones, isAllowedBirthYear, isAllowedHeightCm, zoneSourceOf, type AthleteInput, type AthleteZones } from "@wydolni/core/athlete";
import { isIsoDate } from "@wydolni/core/calendar";
import type { Level } from "@wydolni/core/catalog";
import { PACE_COEFFICIENTS, PACE_ZONES, type T10kSource } from "@wydolni/core/paces";
import { formatPaceRange } from "@wydolni/core/plan-week";
import { trainingLevel } from "@wydolni/core/rules";
import { formatDuration, formatPace } from "@wydolni/core/time";
import type { ProfileRow, ZonesRow } from "@wydolni/data/profile";
import { readPaceZones } from "@wydolni/data/profile";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { useSave } from "@/components/ui/useSave";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { loadAthlete, repos, useLocalData } from "./data";
import { dayMonth, parseDecimal, parseIntOrNull, parseTime } from "./format";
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

function hrOk(v: number | null) {
  return v === null || (v >= 60 && v <= 240);
}

export function ZonesForm({ current, today, onSaved }: { current: ZonesRow | null; today: string; onSaved: () => void }) {
  const stored = readPaceZones(current?.pace_zones);
  const b = stored.basis;
  const [kind, setKind] = useState<BasisKind>(b?.kind ?? "none");
  const [time, setTime] = useState(b && b.kind !== "test30" ? formatDuration(b.timeSeconds) : "");
  const [distance, setDistance] = useState(b?.kind === "test30" ? formatDecimalTrim(b.distanceKm, 3) : "");
  const [beginner, setBeginner] = useState(b?.kind === "test30" ? Boolean(b.beginner) : false);
  const [hrmax, setHrmax] = useState(current?.hr_max ? String(current.hr_max) : "");
  const [lthr, setLthr] = useState(current?.lthr ? String(current.lthr) : "");
  const [lt1, setLt1] = useState(current?.lt1_hr ? String(current.lt1_hr) : "");
  const [lt2, setLt2] = useState(current?.lt2_hr ? String(current.lt2_hr) : "");
  const [lt2Pace, setLt2Pace] = useState(current?.lt2_pace_s_per_km ? formatPace(current.lt2_pace_s_per_km) : "");
  const [validFrom, setValidFrom] = useState(today);
  const [labOpen, setLabOpen] = useState(Boolean(current?.lt1_hr || current?.lt2_hr || current?.lt2_pace_s_per_km));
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
  const nums = { hrmax: parseIntOrNull(hrmax), lthr: parseIntOrNull(lthr), lt1: parseIntOrNull(lt1), lt2: parseIntOrNull(lt2) };
  const lt2PaceS = parseTime(lt2Pace);
  // Bez nowego wyniku zostaje T10K z poprzedniej wersji (np. przyjętej po starcie na nietypowym dystansie).
  const input: AthleteInput = { basis, t10k: kind === "none" ? stored.t10k : null, ...nums, lt2PaceSecPerKm: lt2PaceS };
  const zones = athleteZones(input);

  const errors = {
    time: kind !== "none" && kind !== "test30" && (time.trim() !== "" || submitted) && !timeS ? t("plan.profile.basisTimeError") : undefined,
    distance: kind === "test30" && (distance.trim() !== "" || submitted) && !distKm ? t("plan.profile.basisDistanceError") : undefined,
    hrmax: !hrOk(nums.hrmax) ? t("plan.profile.hrError") : undefined,
    lthr: !hrOk(nums.lthr) ? t("plan.profile.hrError") : undefined,
    lt1: !hrOk(nums.lt1) ? t("plan.profile.hrError") : undefined,
    lt2: !hrOk(nums.lt2) ? t("plan.profile.hrError") : nums.lt1 && nums.lt2 && nums.lt1 >= nums.lt2 ? t("plan.profile.labError") : undefined,
  };
  const valid = Object.values(errors).every((e) => e === undefined) && isIsoDate(validFrom) && (kind === "none" || basis !== null);

  async function save() {
    setSubmitted(true);
    setSaved(false);
    if (!valid) return;
    const ok = await saving.run(() =>
      repos().profile.addVersion({
        validFrom,
        source: zoneSourceOf(input),
        hrMax: nums.hrmax,
        lthr: nums.lthr,
        lt1Hr: nums.lt1,
        lt2Hr: nums.lt2,
        lt2PaceSecPerKm: lt2PaceS,
        paceZones: { basis, t10k: zones.t10k },
        hrZones: zones.hr,
      }),
    );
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
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t("plan.profile.hrmax")} hint={t("plan.profile.hrmaxHint")} inputMode="numeric" numeric value={hrmax} onChange={(e) => edit(setHrmax)(e.target.value)} error={errors.hrmax} />
        <Field label={t("plan.profile.lthr")} hint={t("plan.profile.lthrHint")} inputMode="numeric" numeric value={lthr} onChange={(e) => edit(setLthr)(e.target.value)} error={errors.lthr} />
        <Field label={t("plan.profile.validFrom")} type="date" value={validFrom} onChange={(e) => edit(setValidFrom)(e.target.value)} />
      </div>
      <details
        className="rounded-control border border-line px-4 py-2"
        open={labOpen || Boolean(errors.lt1 || errors.lt2)}
        onToggle={(e) => setLabOpen(e.currentTarget.open)}
      >
        <summary className="min-h-10 pointer-coarse:min-h-11 cursor-pointer content-center text-md font-medium text-ink">{t("plan.profile.labResults")}</summary>
        <div className="grid gap-4 pt-2 pb-2 sm:grid-cols-3">
          <Field label={t("plan.profile.lt1")} inputMode="numeric" numeric value={lt1} onChange={(e) => edit(setLt1)(e.target.value)} error={errors.lt1} />
          <Field label={t("plan.profile.lt2")} inputMode="numeric" numeric value={lt2} onChange={(e) => edit(setLt2)(e.target.value)} error={errors.lt2} />
          <Field label={t("plan.profile.lt2Pace")} hint={t("plan.profile.lt2PaceHint")} numeric value={lt2Pace} onChange={(e) => edit(setLt2Pace)(e.target.value)} />
        </div>
      </details>

      <h3 className="text-md font-semibold text-ink">{t("plan.profile.preview")}</h3>
      <ZonesTable zones={zones} />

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

function hrRange(min: number | null, max: number | null): string {
  if (min !== null && max !== null) return `${min}–${max}`;
  if (max !== null) return `≤ ${max}`;
  if (min !== null) return `≥ ${min}`;
  return "—";
}

export function ZonesTable({ zones }: { zones: AthleteZones }) {
  return (
    <div className="flex flex-col gap-3">
      {zones.t10k !== null ? (
        <div className="flex flex-wrap gap-x-8 gap-y-2">
          <p className="text-md text-ink">
            {t("plan.profile.t10k")}: <span className="font-numeric font-semibold">{formatPace(zones.t10k)}</span>
          </p>
          {zones.threshold ? (
            <p className="text-md text-ink">
              {t("plan.profile.threshold")}: <span className="font-numeric font-semibold">{formatPaceRange(zones.threshold.pace)}</span>{" "}
              <span className="text-muted">({t(`plan.profile.thresholdSource.${zones.threshold.source}` as MessageKey)})</span>
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-md text-muted">{t("plan.profile.noPaces")}</p>
      )}
      {zones.hr ? (
        <p className="text-sm text-muted">{t("plan.profile.hrSource", { source: t(`plan.profile.hrZoneSource.${zones.hr.source}` as MessageKey) })}</p>
      ) : (
        <p className="text-sm text-muted">{t("plan.profile.noHr")}</p>
      )}
      {zones.paces || zones.hr ? (
        <ScrollRegion label={t("plan.profile.zones")}>
          <table className="w-full border-collapse text-md">
            <caption className="sr-only">{t("plan.profile.zones")}</caption>
            <thead>
              <tr className="border-b border-line text-left text-sm text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">
                  {t("plan.profile.zone")}
                </th>
                <th scope="col" className="py-2 pr-3 font-medium">
                  {t("plan.profile.pace")}
                </th>
                <th scope="col" className="py-2 font-medium">
                  {t("plan.profile.hr")}
                </th>
              </tr>
            </thead>
            <tbody>
              {PACE_ZONES.map((zone) => {
                const hr = zones.hr?.zones.find((z) => z.code === zone);
                return (
                  <tr key={zone} className="border-b border-line last:border-0 even:bg-zebra">
                    <th scope="row" className="py-2 pr-3 text-left font-normal">
                      <span className="font-semibold">{zone}</span>
                      <span className="block text-sm text-muted sm:ml-2 sm:inline">{PACE_COEFFICIENTS[zone].label}</span>
                    </th>
                    <td className="py-2 pr-3 font-numeric whitespace-nowrap">{zones.paces ? formatPaceRange(zones.paces[zone]) : "—"}</td>
                    <td className="py-2 font-numeric whitespace-nowrap">{hr ? hrRange(hr.min, hr.max) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ScrollRegion>
      ) : null}
    </div>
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
            const parts = [
              pace.t10k ? `T10K ${formatPace(pace.t10k)}` : null,
              row.hr_max ? `HRmax ${row.hr_max}` : null,
              row.lthr ? `LTHR ${row.lthr}` : null,
              row.lt1_hr && row.lt2_hr ? `LT1/LT2 ${row.lt1_hr}/${row.lt2_hr}` : null,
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

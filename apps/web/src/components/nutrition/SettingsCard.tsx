"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ageFromBirthYear } from "@wydolni/core/meals";
import { MIN_AGE_FOR_DEFICIT } from "@wydolni/core/nutrition";
import { WATER } from "@wydolni/core/water";
import { settingsWithProfile, type NutritionSettings, type ProfileBody } from "@wydolni/data/nutrition";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SaveError } from "@/components/ui/SaveError";
import { useSave } from "@/components/ui/useSave";
import { useAccount } from "@/lib/account";
import { Field } from "@/components/ui/Field";
import { checkNumber, editedValue, fmt, toField } from "./format";
import type { Repos } from "./model";
import { SectionTitle, Segmented, Select } from "./ui";
import { InlineError, focusInvalidSoon } from "@/components/ui/FormErrors";
import { Notice } from "@/components/ui/Notice";

type Props = {
  settings: NutritionSettings | null;
  profile: ProfileBody | null;
  day: string;
  repos: Repos;
  onSaved: () => void;
  /** aktywny cel wagowy ustawia kalorie — ręczny wybór celu jest wtedy tylko informacją */
  goalDriven?: boolean;
  /** Inside a `FoldCard` that already gives the surface and the heading. */
  bare?: boolean;
};

/** Wartość z profilu (tylko do odczytu) z linkiem do profilu — jedno miejsce wpisywania roku i wzrostu. */
function ProfileValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm font-medium text-ink">{label}</span>
      <p className="flex min-h-10 pointer-coarse:min-h-11 flex-wrap items-center gap-x-2 text-md">
        <span className="font-numeric font-semibold text-ink">{value}</span>
        <span className="text-sm text-muted">{t("nutrition.settings.fromProfile")} ·</span>
        <Link href="/app/profil" className="inline-flex min-h-10 pointer-coarse:min-h-11 items-center text-sm font-semibold text-accent underline-offset-2 hover:underline">
          {t("nutrition.settings.changeInProfile")}
        </Link>
      </p>
    </div>
  );
}

const GOALS = [
  { value: "0", key: "maintain" },
  { value: "250", key: "light" },
  { value: "500", key: "moderate" },
] as const;

export function SettingsCard({ settings, profile, day, repos, onSaved, goalDriven = false, bare = false }: Props) {
  const profileYear = profile?.birth_year ?? null;
  const profileHeight = profile?.height_cm ?? null;
  const effective = settingsWithProfile(settings, profile);
  const [editing, setEditing] = useState(settings === null);
  const [sex, setSex] = useState<"male" | "female" | null>(settings?.sex ?? null);
  const [birthYear, setBirthYear] = useState(settings ? String(settings.birth_year) : "");
  const [height, setHeight] = useState(toField(settings?.height_cm, 0));
  const [weight, setWeight] = useState(toField(settings?.weight_kg));
  const [goal, setGoal] = useState(String(settings?.deficit_per_day ?? 0));
  const [water, setWater] = useState(toField(settings?.water_ml_per_kg ?? null, 0));
  const [submitted, setSubmitted] = useState(false);
  const save = useSave();
  // The account has no column for it, so with an account the default applies.
  const account = useAccount().status;
  const waterEditable = account === "signedOut" || account === "disabled";

  const year = Number(day.slice(0, 4));
  // Pola z profilu nie są edytowane tutaj; wpis lokalny zostaje jako zapas (bez migracji).
  const checks = {
    birthYear: profileYear !== null ? { value: settings?.birth_year ?? profileYear, error: null } : checkNumber(birthYear, 1900, year - 10, true),
    height: profileHeight !== null ? { value: settings?.height_cm ?? profileHeight, error: null } : checkNumber(height, 100, 250, true),
    weight: checkNumber(weight, 25, 300),
    water: waterEditable ? checkNumber(water, WATER.settingMlPerKg.min, WATER.settingMlPerKg.max) : { value: null, error: null },
  };
  const ageYear = profileYear ?? checks.birthYear.value;
  const minor = ageYear !== null && ageFromBirthYear(ageYear, day) < MIN_AGE_FOR_DEFICIT;
  const err = (k: keyof typeof checks, min: number, max: number) =>
    submitted && checks[k].error
      ? checks[k].error === "required"
        ? t("nutrition.errors.required")
        : checks[k].error === "range"
          ? t("nutrition.errors.range", { min, max })
          : t("nutrition.errors.number")
      : undefined;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    focusInvalidSoon(e.currentTarget as HTMLFormElement);
    if (!sex || Object.values(checks).some((c) => c.error)) return;
    const saved = await save.run(() =>
      repos.nutrition.saveSettings({
        sex,
        birth_year: Math.round(checks.birthYear.value!),
        height_cm: Math.round(checks.height.value!),
        weight_kg: editedValue(weight, checks.weight.value, settings?.weight_kg),
        // Poniżej 18 lat bez deficytu (core i tak go wyzeruje — tu nie zapisujemy celu redukcyjnego).
        deficit_per_day: minor ? 0 : Number(goal),
        water_ml_per_kg: checks.water.value,
      }),
    );
    if (!saved) return;
    setSubmitted(false);
    setEditing(false);
    onSaved();
  }

  const Surface = bare ? "div" : Card;
  return (
    <Surface className="flex flex-col gap-4" {...(bare ? {} : { "aria-labelledby": "settings-title" })}>
      <div className="flex flex-col gap-1">
        {bare ? null : <SectionTitle id="settings-title">{t("nutrition.settings.title")}</SectionTitle>}
        <p className="text-sm text-muted">{t("nutrition.settings.lead")}</p>
        {profileYear !== null || profileHeight !== null ? <p className="text-sm text-muted">{t("nutrition.settings.profileHint")}</p> : null}
      </div>

      {!editing && effective ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-numeric text-md text-ink">
            {[
              t(`nutrition.settings.${effective.sex}`),
              String(effective.birth_year),
              `${effective.height_cm} cm`,
              effective.weight_kg !== null ? `${fmt(effective.weight_kg)} kg` : null,
              goalDriven
                ? t("nutrition.settings.goalDrivenShort")
                : t(`nutrition.settings.goals.${GOALS.find((g) => Number(g.value) === effective.deficit_per_day)?.key ?? "maintain"}`),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <Button variant="secondary" onClick={() => setEditing(true)}>
            {t("nutrition.settings.edit")}
          </Button>
        </div>
      ) : (
        <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4" noValidate>
          <Segmented
            label={t("nutrition.settings.sex")}
            options={[
              { value: "female", label: t("nutrition.settings.female") },
              { value: "male", label: t("nutrition.settings.male") },
            ]}
            value={sex}
            onChange={setSex}
            invalid={submitted && !sex}
          />
          {submitted && !sex ? (
            <div className="-mt-3">
              <InlineError>{t("nutrition.errors.pick")}</InlineError>
            </div>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-3">
            {profileYear !== null ? (
              <ProfileValue label={t("nutrition.settings.birthYear")} value={String(profileYear)} />
            ) : (
              <Field label={t("nutrition.settings.birthYear")} inputMode="numeric" numeric value={birthYear} onChange={(e) => setBirthYear(e.target.value)} error={err("birthYear", 1900, year - 10)} />
            )}
            {profileHeight !== null ? (
              <ProfileValue label={t("nutrition.settings.height")} value={`${profileHeight} cm`} />
            ) : (
              <Field label={t("nutrition.settings.height")} inputMode="numeric" numeric value={height} onChange={(e) => setHeight(e.target.value)} error={err("height", 100, 250)} />
            )}
            <Field
              label={t("nutrition.settings.weight")}
              inputMode="decimal"
              numeric
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              error={err("weight", 25, 300)}
              hint={t("nutrition.settings.weightHint")}
            />
          </div>
          {waterEditable ? (
            <Field
              label={t("nutrition.water.setting")}
              inputMode="numeric"
              numeric
              value={water}
              placeholder={String(WATER.defaultMlPerKg)}
              onChange={(e) => setWater(e.target.value)}
              error={err("water", WATER.settingMlPerKg.min, WATER.settingMlPerKg.max)}
              hint={t("nutrition.water.settingHint")}
              className="max-w-xs"
            />
          ) : null}
          {minor ? (
            <Notice>{t("nutrition.settings.minorGoal")}</Notice>
          ) : goalDriven ? (
            <Notice>{t("nutrition.settings.goalDriven")}</Notice>
          ) : (
            <Select label={t("nutrition.settings.goal")} value={goal} onChange={(e) => setGoal(e.target.value)} hint={t("nutrition.settings.goalHint")} className="max-w-md">
              {GOALS.map((g) => (
                <option key={g.value} value={g.value}>
                  {t(`nutrition.settings.goals.${g.key}`)}
                </option>
              ))}
            </Select>
          )}
          <SaveError show={save.error} />
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={save.busy}>
              {t("nutrition.settings.save")}
            </Button>
            {settings ? (
              <Button variant="secondary" onClick={() => setEditing(false)}>
                {t("nutrition.cancel")}
              </Button>
            ) : null}
          </div>
        </form>
      )}
    </Surface>
  );
}

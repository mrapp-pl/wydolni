import { useEffect, useRef, useState, type ComponentRef } from "react";
import { type TextInput, View } from "react-native";
import { athleteZones, isAllowedBirthYear, isAllowedHeightCm, zoneSourceOf, type AthleteInput } from "@wydolni/core/athlete";
import type { Level } from "@wydolni/core/catalog";
import { PACE_ZONES, type T10kSource } from "@wydolni/core/paces";
import { formatPaceRange } from "@wydolni/core/plan-week";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { readHrReportLimits } from "@wydolni/core/zones";
import { attempt } from "@wydolni/data/attempt";
import { readPaceZones, type ProfileRow, type ZonesRow } from "@wydolni/data/profile";
import { space } from "@wydolni/ui-tokens";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { loadAthlete, repos, useLocalData } from "@/components/plan/data";
import { focusFirstInvalid } from "@/lib/focus-first-invalid";
import { dayMonth, parseDecimal, parseIntOrNull, parseTime } from "@/components/plan/format";
import { Badge } from "@/components/ui/Badge";
import { Row } from "@/components/ui/Row";
import { Segmented } from "@/components/ui/Segmented";
import { SwitchRow } from "@/components/ui/SwitchRow";
import { AppText } from "@/components/ui/AppText";
import { LoadingState } from "@/components/ui/LoadingState";
import { LoadErrorState } from "@/components/ui/LoadErrorState";
import { ErrorText } from "@/components/ui/ErrorText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { DIGITS_WITH_PUNCTUATION } from "@/components/ui/keyboard";
import { Screen } from "@/components/ui/Screen";
import { formatDecimalTrim } from "@wydolni/core/calculators";

type Kind = "10k" | "5k" | "hm" | "test30";

function Basics({ profile, today, onSaved }: { profile: ProfileRow | null; today: string; onSaved: () => void }) {
  const [year, setYear] = useState(profile?.birth_year ? String(profile.birth_year) : "");
  const [height, setHeight] = useState(profile?.height_cm ? String(profile.height_cm) : "");
  const [confirmed, setConfirmed] = useState(Boolean(profile?.age_confirmed_at));
  const [level, setLevel] = useState<Level>(profile?.level ?? "B");
  const [submitted, setSubmitted] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const by = parseIntOrNull(year);
  const yearOk = by !== null && isAllowedBirthYear(by, Number(today.slice(0, 4)));
  // Wzrost nieobowiązkowy: puste pole = brak (żywienie bierze wtedy wartość z „Dane do wyliczeń”).
  const heightCm = parseIntOrNull(height);
  const heightOk = height.trim() === "" || (heightCm !== null && isAllowedHeightCm(heightCm));
  // #2244: after a failed save the first invalid field takes focus (after the render that shows the errors).
  const yearRef = useRef<ComponentRef<typeof TextInput>>(null);
  const heightRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [failedTries, setFailedTries] = useState(0);
  useEffect(() => {
    if (failedTries === 0) return;
    focusFirstInvalid(["year", "height"] as const, { year: !yearOk, height: !heightOk }, { year: yearRef, height: heightRef });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only after a failed save, not while typing
  }, [failedTries]);
  async function save() {
    setSubmitted(true);
    if (!yearOk || !confirmed || !heightOk) {
      setFailedTries((n) => n + 1);
      return;
    }
    const result = await attempt(() =>
      repos.profile.save({ birthYear: by, level, heightCm: height.trim() === "" ? null : heightCm, ageConfirmed: true }),
    );
    setSaveFailed(!result.ok);
    if (!result.ok) {
      setSaved(false);
      return;
    }
    setSaved(true);
    onSaved();
  }
  return (
    <Card>
      <AppText variant="title">{t("plan.profile.basics")}</AppText>
      <Field
        label={t("plan.profile.birthYear")}
        keyboardType="number-pad"
        numeric
        value={year}
        onChangeText={setYear}
        inputRef={yearRef}
        error={submitted && !yearOk ? t("plan.profile.birthYearError") : undefined}
      />
      <Field
        label={t("plan.profile.height")}
        hint={t("plan.profile.heightHint")}
        keyboardType="number-pad"
        numeric
        value={height}
        onChangeText={setHeight}
        inputRef={heightRef}
        error={(submitted || height.trim().length >= 3) && !heightOk ? t("plan.profile.heightError") : undefined}
      />
      <SwitchRow label={t("plan.profile.ageConfirm")} value={confirmed} onChange={setConfirmed} />
      {submitted && !confirmed ? (
        <ErrorText>{t("plan.profile.ageConfirmError")}</ErrorText>
      ) : null}
      <Segmented
        label={t("plan.profile.level")}
        value={level}
        options={(["A", "B", "C"] as const).map((l) => ({ value: l, label: l }))}
        onChange={setLevel}
      />
      <AppText variant="caption" tone="muted">
        {t("plan.profile.levelHint")}
      </AppText>
      <Button label={t("plan.profile.save")} onPress={save} />
      {saveFailed ? <ErrorText>{t("common.saveError")}</ErrorText> : null}
      {saved ? <AppText tone="ok" accessibilityLiveRegion="polite">{t("plan.profile.saved")}</AppText> : null}
    </Card>
  );
}

function Zones({ current, today, onSaved }: { current: ZonesRow | null; today: string; onSaved: () => void }) {
  const stored = readPaceZones(current?.pace_zones);
  const b = stored.basis;
  const [kind, setKind] = useState<Kind>(b?.kind ?? "10k");
  const [time, setTime] = useState(b && b.kind !== "test30" ? formatDuration(b.timeSeconds) : "");
  const [dist, setDist] = useState(b?.kind === "test30" ? formatDecimalTrim(b.distanceKm, 3) : "");
  const [hrmax, setHrmax] = useState(current?.hr_max ? String(current.hr_max) : "");
  const [lthr, setLthr] = useState(current?.lthr ? String(current.lthr) : "");
  const [lt1, setLt1] = useState(current?.lt1_hr ? String(current.lt1_hr) : "");
  const [lt2, setLt2] = useState(current?.lt2_hr ? String(current.lt2_hr) : "");
  const [saved, setSaved] = useState(false);
  // Granice stref z raportu wpisuje się w przeglądarce; telefon je zachowuje przy zapisie nowej wersji.
  const hrReport = readHrReportLimits(current?.hr_zones);
  const timeS = parseTime(time);
  const km = parseDecimal(dist);
  const basis: T10kSource | null = kind === "test30" ? (km ? { kind, distanceKm: km } : null) : timeS ? { kind, timeSeconds: timeS } : null;
  const nums = { hrmax: parseIntOrNull(hrmax), lthr: parseIntOrNull(lthr), lt1: parseIntOrNull(lt1), lt2: parseIntOrNull(lt2) };
  const input: AthleteInput = { basis, t10k: basis ? null : stored.t10k, ...nums, lt2PaceSecPerKm: current?.lt2_pace_s_per_km ?? null, hrReport };
  const zones = athleteZones(input);
  const hrBad = Object.values(nums).some((v) => v !== null && (v < 60 || v > 240)) || (nums.lt1 !== null && nums.lt2 !== null && nums.lt1 >= nums.lt2);

  async function save() {
    if (hrBad || (!basis && !stored.t10k && !nums.hrmax && !nums.lthr)) return;
    await repos.profile.addVersion({
      validFrom: today,
      source: zoneSourceOf(input),
      hrMax: nums.hrmax,
      lthr: nums.lthr,
      lt1Hr: nums.lt1,
      lt2Hr: nums.lt2,
      lt2PaceSecPerKm: current?.lt2_pace_s_per_km ?? null,
      paceZones: { basis, t10k: zones.t10k },
      hrZones: zones.hr,
    });
    setSaved(true);
    onSaved();
  }

  return (
    <Card>
      <AppText variant="title">{t("plan.profile.zones")}</AppText>
      <Segmented
        label={t("plan.profile.basisKind")}
        value={kind}
        options={[
          { value: "10k", label: "10 km" },
          { value: "5k", label: "5 km" },
          { value: "hm", label: "HM" },
          { value: "test30", label: "30 min" },
        ]}
        onChange={setKind}
      />
      {kind === "test30" ? (
        <Field label={t("plan.profile.basisDistance")} keyboardType="decimal-pad" numeric value={dist} onChangeText={setDist} />
      ) : (
        <Field
          label={t("plan.profile.basisTime")}
          hint={t("plan.profile.basisTimeHint")}
          numeric
          keyboardType={DIGITS_WITH_PUNCTUATION}
          autoCorrect={false}
          value={time}
          onChangeText={setTime}
          error={time !== "" && !timeS ? t("plan.profile.basisTimeError") : undefined}
        />
      )}
      <Field label={t("plan.profile.hrmax")} keyboardType="number-pad" numeric value={hrmax} onChangeText={setHrmax} />
      <Field label={t("plan.profile.lthr")} keyboardType="number-pad" numeric value={lthr} onChangeText={setLthr} />
      <Field label={t("plan.profile.lt1")} keyboardType="number-pad" numeric value={lt1} onChangeText={setLt1} />
      <Field
        label={t("plan.profile.lt2")}
        keyboardType="number-pad"
        numeric
        value={lt2}
        onChangeText={setLt2}
        error={hrBad ? t("plan.profile.labError") : undefined}
      />
      <AppText variant="label">{t("plan.profile.preview")}</AppText>
      {zones.t10k !== null ? (
        <AppText>
          {t("plan.profile.t10k")}: <AppText variant="number">{formatPace(zones.t10k)}</AppText>
        </AppText>
      ) : (
        <AppText tone="muted">{t("plan.profile.noPaces")}</AppText>
      )}
      {zones.paces || zones.hr ? (
        <View style={{ gap: space.xs }}>
          {PACE_ZONES.map((z) => {
            const hr = zones.hr?.zones.find((x) => x.code === z);
            const hrText = hr ? (hr.min !== null && hr.max !== null ? `${hr.min}–${hr.max}` : hr.max !== null ? `≤ ${hr.max}` : `≥ ${hr.min}`) : "—";
            return (
              <Row key={z} wrap={false}>
                <AppText variant="label" style={{ width: 52 }}>
                  {z}
                </AppText>
                <AppText variant="number" style={{ width: 96 }}>
                  {zones.paces ? formatPaceRange(zones.paces[z]) : "—"}
                </AppText>
                <AppText variant="number">{hrText}</AppText>
              </Row>
            );
          })}
        </View>
      ) : null}
      {hrReport ? (
        <AppText variant="caption" tone="muted">
          {t("plan.profile.report.mobileNote")}
        </AppText>
      ) : null}
      <Button label={t("plan.profile.saveZones")} onPress={save} />
      {saved ? <AppText tone="ok" accessibilityLiveRegion="polite">{t("plan.profile.zonesSaved")}</AppText> : null}
    </Card>
  );
}

export default function ProfileScreen() {
  const { data, today, failed, reload } = useLocalData(async (day) => ({ ...(await loadAthlete(day)), history: await repos.profile.history() }));
  if (!data || !today) {
    return (
      <Screen>
        {failed ? <LoadErrorState onRetry={reload} /> : <LoadingState />}
      </Screen>
    );
  }
  return (
    <Screen>
      <AppText tone="muted">{t("plan.profile.lead")}</AppText>
      <Basics key={data.profile ? "saved" : "new"} profile={data.profile} today={today} onSaved={reload} />
      <Zones key={data.zonesRow?.id ?? "none"} current={data.zonesRow} today={today} onSaved={reload} />
      <Card>
        <AppText variant="title">{t("plan.profile.history")}</AppText>
        {data.history.length === 0 ? <AppText tone="muted">{t("plan.profile.historyEmpty")}</AppText> : null}
        {data.history.map((row) => {
          const pace = readPaceZones(row.pace_zones);
          return (
            <View key={row.id} style={{ gap: space.xs }}>
              <Row>
                <AppText variant="label">
                  {dayMonth(row.valid_from)} {row.valid_from.slice(0, 4)}
                </AppText>
                <Badge>{t(`plan.profile.source.${row.source}` as MessageKey)}</Badge>
                {row.id === data.zonesRow?.id ? <Badge tone="ok">{t("plan.profile.current")}</Badge> : null}
              </Row>
              <AppText variant="number" tone="muted">
                {[pace.t10k ? `T10K ${formatPace(pace.t10k)}` : null, row.hr_max ? `HRmax ${row.hr_max}` : null].filter(Boolean).join(" · ")}
              </AppText>
            </View>
          );
        })}
      </Card>
    </Screen>
  );
}

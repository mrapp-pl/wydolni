"use client";

import { useEffect, useRef, useState } from "react";
import { decodeUtf8 } from "@wydolni/core/activity-import";
import { ActivityParseError } from "@wydolni/core/activity-model";
import { courseProfile, parseCourseGpx, type CourseProfile } from "@wydolni/core/course";
import type { FuelIntake } from "@wydolni/core/fueling";
import { formatKm } from "@wydolni/core/plan-week";
import { formatDecimal } from "@wydolni/core/calculators";
import { COURSE_VS_TRAINING, type CourseVsTraining } from "@wydolni/core/course-vs-training";
import { searchWithHilly } from "@wydolni/core/activity-filter";
import Link from "next/link";
import { createRacesRepo, type RaceCourseData } from "@wydolni/data/races";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DropZone } from "@/components/ui/DropZone";
import { getStore } from "@/lib/data";
import { SectionTitle, Stat } from "@/components/plan/ui";
import { ElevationChart } from "./ElevationChart";
import { Notice } from "@/components/ui/Notice";

const MAX_COURSE_MB = 10;

/** Trasa z pliku GPX → profil (dystans, wysokość) zapisany przy starcie. Parsowanie w przeglądarce (GPX to otwarty format). */
export function CourseCard({
  raceId,
  distanceKm,
  course,
  profile,
  courseS,
  intakes,
  aidStationsKm,
  intakeLabel,
  onChanged,
  vsTraining = null,
}: {
  raceId: string;
  distanceKm: number;
  course: RaceCourseData | undefined;
  /** profil przeskalowany do dystansu oficjalnego */
  profile: CourseProfile | null;
  /** korekta czasu za teren (s) */
  courseS: number | null;
  intakes: readonly FuelIntake[];
  aidStationsKm: readonly number[];
  intakeLabel: (intake: FuelIntake) => string;
  onChanged: () => void;
  /** course climb vs the user's recent runs (#2222); null = not enough data */
  vsTraining?: CourseVsTraining | null;
}) {
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const [dragging, setDragging] = useState(false);

  // Wyłączony na czas czytania przycisk gubi fokus; po zakończeniu wracamy na niego (klawiatura, czytnik ekranu).
  const wasBusy = useRef(false);
  useEffect(() => {
    if (wasBusy.current && !busy) trigger.current?.focus();
    wasBusy.current = busy;
  }, [busy]);

  async function load(file: File) {
    setError(null);
    setLoaded(false);
    if (file.size > MAX_COURSE_MB * 1024 * 1024) {
      setError(t("races.course.error.TOO_BIG"));
      return;
    }
    setBusy(true);
    try {
      const text = decodeUtf8(new Uint8Array(await file.arrayBuffer()));
      const track = parseCourseGpx(text);
      const raw = courseProfile(track);
      if (!raw) {
        setError(t("races.course.error.NO_ELEVATION"));
        return;
      }
      await createRacesRepo(getStore()).setDetails(raceId, {
        course: { points: raw.points, sourceDistanceM: raw.distanceM, name: track.name },
        elevationGainM: raw.gainM,
        elevationLossM: raw.lossM,
      });
      setLoaded(true);
      onChanged();
    } catch (e) {
      const code = e instanceof ActivityParseError ? e.code : "other";
      setError(t((code === "EMPTY" || code === "NOT_GPX" ? `races.course.error.${code}` : "races.course.error.other") as MessageKey));
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove() {
    setConfirmingRemove(false);
    await createRacesRepo(getStore()).setDetails(raceId, { course: undefined, elevationGainM: undefined, elevationLossM: undefined });
    onChanged();
  }

  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("races.course.title")}</SectionTitle>
      {profile && course ? (
        <>
          <div className="flex flex-wrap gap-x-8 gap-y-3">
            <Stat label={t("races.course.gain")} value={`${profile.gainM} m`} />
            <Stat label={t("races.course.loss")} value={`${profile.lossM} m`} />
            <Stat label={t("races.course.range")} value={`${Math.round(profile.minEleM)}–${Math.round(profile.maxEleM)} m`} />
            <Stat label={t("races.course.distance")} value={`${formatKm(course.sourceDistanceM / 1000, 2)} km`} />
          </div>
          <ElevationChart profile={profile} intakes={intakes} aidStationsKm={aidStationsKm} intakeLabel={intakeLabel} />
          <p className="text-sm text-muted">
            {course.name ? `${course.name} · ` : ""}
            {t("races.course.scaled", { km: formatKm(distanceKm, 2) })}
            {courseS !== null && Math.round(courseS) !== 0
              ? ` ${t("races.course.correction", { sign: courseS > 0 ? "+" : "−", s: Math.abs(Math.round(courseS)) })}`
              : ""}
          </p>
        </>
      ) : (
        <p className="max-w-prose text-md text-muted">{t("races.course.lead")}</p>
      )}
      {vsTraining ? (
        <p className="max-w-prose text-md text-ink">
          {t("races.course.vsTraining", {
            course: formatDecimal(vsTraining.coursePerKm, 0),
            weeks: COURSE_VS_TRAINING.weeks,
            avg: formatDecimal(vsTraining.avgPerKm, 0),
            max: formatDecimal(vsTraining.maxPerKm, 0),
            runs: vsTraining.runs,
          })}{" "}
          <Link
            href={`/app/dziennik${searchWithHilly("", true)}`}
            className="inline-flex min-h-10 items-center font-semibold text-accent underline underline-offset-2 pointer-coarse:min-h-11"
          >
            {t("races.course.hillyRuns")}
          </Link>
        </p>
      ) : null}
      <DropZone
        dragging={dragging}
        onDragActive={setDragging}
        onFiles={(e) => {
          const file = e.dataTransfer.files[0];
          if (file) void load(file);
        }}
        compact
      >
        <input
          ref={input}
          type="file"
          accept=".gpx,application/gpx+xml"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void load(file);
          }}
        />
        <Button ref={trigger} variant="secondary" onClick={() => input.current?.click()} disabled={busy}>
          {busy ? t("races.course.parsing") : course ? t("races.course.replace") : t("races.course.upload")}
        </Button>
        <span className="text-sm text-muted">{t("races.course.drop")}</span>
        {course ? (
          <>
            <Button variant="danger" onClick={() => setConfirmingRemove(true)} className="ml-auto">
              {t("races.course.remove")}
            </Button>
            <ConfirmDialog
              open={confirmingRemove}
              message={t("races.course.removeConfirm")}
              onConfirm={remove}
              onCancel={() => setConfirmingRemove(false)}
            />
          </>
        ) : null}
      </DropZone>
      {/* Wynik wczytania: błąd jako alert, sukces jako status (region stale w DOM, żeby zmiana została ogłoszona). */}
      <p role="status" className="sr-only">
        {loaded ? t("races.course.loaded") : ""}
      </p>
      {error ? (
        <div role="alert">
          <Notice tone="warn" announce={false}>
            <p>{error}</p>
          </Notice>
        </div>
      ) : null}
    </Card>
  );
}

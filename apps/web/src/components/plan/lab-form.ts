// Heart-rate and lab part of the zones form as pure functions: stored version → text fields → validation → `ZonesInput`.
// Nothing here knows whose zones are edited or where they are saved: the caller passes the current version and saves the
// result (the runner in the profile, a coach for an athlete).

import { type AthleteInput, type AthleteZones, athleteZones, zoneSourceOf } from "@wydolni/core/athlete";
import { isIsoDate } from "@wydolni/core/calendar";
import { formatPace } from "@wydolni/core/time";
import { checkHrReportLimits, HR_REPORT_LIMIT_COUNT, HR_REPORT_RANGE, type HrReportCheck, type HrReportErrorCode, readHrReportLimits } from "@wydolni/core/zones";
import { readPaceZones, type StoredPaceZones, type ZonesInput, type ZonesRow } from "@wydolni/data/profile";
import { parseIntOrNull, parseTime } from "./format";

/** Field texts exactly as typed. */
export interface LabForm {
  hrmax: string;
  lthr: string;
  lt1: string;
  lt2: string;
  /** m:ss per km */
  lt2Pace: string;
  /** six limits: bottom of zone 1, then the tops of zones 1–5; all empty = no report limits */
  report: readonly string[];
  /** YYYY-MM-DD; for lab results the test date */
  validFrom: string;
}

export type LabFieldError = "hr" | "labOrder" | "pace" | "date";

export interface LabFormCheck {
  valid: boolean;
  errors: Partial<Record<"hrmax" | "lthr" | "lt1" | "lt2" | "lt2Pace" | "validFrom", LabFieldError>>;
  report: HrReportCheck;
  /** what core needs to calculate the zones; broken fields are left out */
  input: Pick<AthleteInput, "hrmax" | "lthr" | "lt1" | "lt2" | "lt2PaceSecPerKm" | "hrReport">;
}

const text = (v: number | null | undefined) => (v ? String(v) : "");

export function labFormFromZones(row: ZonesRow | null | undefined, today: string): LabForm {
  const limits = readHrReportLimits(row?.hr_zones);
  return {
    hrmax: text(row?.hr_max),
    lthr: text(row?.lthr),
    lt1: text(row?.lt1_hr),
    lt2: text(row?.lt2_hr),
    lt2Pace: row?.lt2_pace_s_per_km ? formatPace(row.lt2_pace_s_per_km) : "",
    report: Array.from({ length: HR_REPORT_LIMIT_COUNT }, (_, i) => text(limits?.[i])),
    validFrom: today,
  };
}

/** Does the form hold anything from a lab test (then the lab section starts open)? */
export const hasLabData = (form: LabForm) => [form.lt1, form.lt2, form.lt2Pace, ...form.report].some((v) => v.trim() !== "");

/** Empty = null, text that is not a whole number = NaN (an error, not "no value"). */
const bpm = (v: string) => (v.trim() === "" ? null : (parseIntOrNull(v) ?? NaN));
const bpmOk = (v: number | null) => v === null || (v >= HR_REPORT_RANGE.min && v <= HR_REPORT_RANGE.max);

export function checkLabForm(form: LabForm): LabFormCheck {
  const nums = { hrmax: bpm(form.hrmax), lthr: bpm(form.lthr), lt1: bpm(form.lt1), lt2: bpm(form.lt2) };
  const errors: LabFormCheck["errors"] = {};
  for (const key of ["hrmax", "lthr", "lt1", "lt2"] as const) if (!bpmOk(nums[key])) errors[key] = "hr";
  if (!errors.lt1 && !errors.lt2 && nums.lt1 !== null && nums.lt2 !== null && nums.lt1 >= nums.lt2) errors.lt2 = "labOrder";
  const lt2PaceSecPerKm = parseTime(form.lt2Pace);
  if (form.lt2Pace.trim() !== "" && lt2PaceSecPerKm === null) errors.lt2Pace = "pace";
  if (!isIsoDate(form.validFrom)) errors.validFrom = "date";
  const report = checkHrReportLimits(form.report.map(bpm));
  return {
    valid: Object.keys(errors).length === 0 && report.kind !== "error",
    errors,
    report,
    input: { ...nums, lt2PaceSecPerKm, hrReport: report.kind === "ok" ? report.limits : null },
  };
}

/** Error of one report field to show now: while typing ("15" of "150") stay quiet, saving checks everything. */
export function reportFieldError(form: LabForm, check: LabFormCheck, index: number, submitted: boolean): HrReportErrorCode | null {
  const code = check.report.kind === "error" ? (check.report.errors[index] ?? null) : null;
  return code && (submitted || (code !== "missing" && form.report[index]!.trim().length >= 3)) ? code : null;
}

/** Zones for the preview (also from an unfinished form). `pace` = base result; default: the one from the current version. */
export function labFormZones(form: LabForm, pace: StoredPaceZones): AthleteZones {
  return athleteZones({ ...pace, ...checkLabForm(form).input });
}

/**
 * Form → new zones version, or null when the form is not valid. The base result (paces) comes from `pace`, or from
 * `current` when the caller edits only heart rate. Resting heart rate and LT1 pace have no field here, so they are
 * carried over from `current` instead of being lost.
 */
export function labFormToZonesInput(form: LabForm, current: ZonesRow | null | undefined, pace: StoredPaceZones = readPaceZones(current?.pace_zones)): ZonesInput | null {
  const { valid, input } = checkLabForm(form);
  if (!valid) return null;
  const full: AthleteInput = { ...pace, ...input };
  const zones = athleteZones(full);
  return {
    validFrom: form.validFrom,
    source: zoneSourceOf(full),
    hrMax: input.hrmax,
    hrRest: current?.hr_rest ?? null,
    lthr: input.lthr,
    lt1Hr: input.lt1,
    lt2Hr: input.lt2,
    lt1PaceSecPerKm: current?.lt1_pace_s_per_km ?? null,
    lt2PaceSecPerKm: input.lt2PaceSecPerKm,
    paceZones: { basis: pace.basis, t10k: zones.t10k },
    hrZones: zones.hr,
  };
}

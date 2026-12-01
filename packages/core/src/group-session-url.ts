// Stan „Treningu grupowego” w adresie URL: ?z=T10K&n=5&d=1000&r=90&g=10k-3000,10k-3300
// (z = strefa, n = odcinki, d = dystans odcinka w m, r = przerwa w s, g = wyniki grup: dystans-czas w s).
// Parsowanie jest odporne: złe lub obce wartości zastępuje domyślna, więc link od obcej osoby nigdy nie wywala widoku.
// Nazwy grup nie trafiają do adresu (zawsze A/B/C). Bez UI i serwera.

import { type PaceZone, PACE_ZONES } from "./paces";
import { MAX_GROUPS, MAX_REPS, VOLUME_VARIANT_IDS, type GroupInput, type GroupWorkout, type VolumeVariantId } from "./group-session";

export type GroupResultKind = "5k" | "10k" | "hm";
export const GROUP_RESULT_KINDS: readonly GroupResultKind[] = ["5k", "10k", "hm"];

export interface GroupResultEntry {
  kind: GroupResultKind;
  timeSeconds: number;
}

export interface GroupSessionState {
  workout: GroupWorkout;
  groups: GroupResultEntry[];
}

export const DEFAULT_GROUP_STATE: GroupSessionState = {
  workout: { reps: 5, distanceM: 1000, zone: "T10K", restS: 90 },
  groups: [
    { kind: "10k", timeSeconds: 3000 },
    { kind: "10k", timeSeconds: 3300 },
  ],
};

const MAX_DISTANCE_M = 10_000;
const MAX_REST_S = 1800;
const MAX_RESULT_S = 6 * 3600;

const intIn = (raw: string | null, min: number, max: number, fallback: number): number => {
  if (raw === null || !/^\d{1,6}$/.test(raw)) return fallback;
  const n = Number(raw);
  return n >= min && n <= max ? n : fallback;
};

/** Wejście dla `groupPaces` z wpisów grup. */
export function toGroupInputs(groups: readonly GroupResultEntry[]): GroupInput[] {
  return groups.map((g) => ({ result: { kind: g.kind, timeSeconds: g.timeSeconds } }));
}

export function parseGroupState(params: { get(name: string): string | null }): GroupSessionState {
  const d = DEFAULT_GROUP_STATE.workout;
  const zoneRaw = params.get("z");
  const zone: PaceZone = PACE_ZONES.includes(zoneRaw as PaceZone) ? (zoneRaw as PaceZone) : d.zone;
  const workout: GroupWorkout = {
    zone,
    reps: intIn(params.get("n"), 1, MAX_REPS, d.reps),
    distanceM: intIn(params.get("d"), 50, MAX_DISTANCE_M, d.distanceM),
    restS: intIn(params.get("r"), 0, MAX_REST_S, d.restS),
  };
  const groups: GroupResultEntry[] = [];
  for (const part of (params.get("g") ?? "").split(",")) {
    const m = /^(5k|10k|hm)-(\d{1,6})$/.exec(part);
    if (!m) continue;
    const timeSeconds = Number(m[2]);
    if (timeSeconds < 60 || timeSeconds > MAX_RESULT_S) continue;
    groups.push({ kind: m[1] as GroupResultKind, timeSeconds });
    if (groups.length === MAX_GROUPS) break;
  }
  return { workout, groups: groups.length > 0 ? groups : DEFAULT_GROUP_STATE.groups.map((g) => ({ ...g })) };
}

/** Wariant objętości z adresu (?v=lighter|base|stronger); brak lub obca wartość → „base”. */
export function parseGroupVariant(params: { get(name: string): string | null }): VolumeVariantId {
  const v = params.get("v");
  return VOLUME_VARIANT_IDS.find((id) => id === v) ?? "base";
}

/** Zapis do adresu (zaczyna się od „?”). Czasy zaokrąglone do pełnych sekund. Wariant inny niż „base” dopisuje &v=. */
export function serializeGroupState(state: GroupSessionState, variant: VolumeVariantId = "base"): string {
  const { workout: w } = state;
  const g = state.groups.map((x) => `${x.kind}-${Math.round(x.timeSeconds)}`).join(",");
  return `?z=${w.zone}&n=${w.reps}&d=${w.distanceM}&r=${w.restS}&g=${g}${variant === "base" ? "" : `&v=${variant}`}`;
}

// Stan „Karty startu” w adresie URL: ?d=hm&t=6000&s=09:00&f=1
// (d = dystans: 5k/10k/hm/marathon, t = cel w sekundach, s = godzina startu HH:MM, f = 1 → plan żeli).
// Parsowanie jest odporne: złe lub obce wartości zastępuje domyślna, więc link od obcej osoby nie wywala widoku.
// Bez UI i serwera; żadnych danych osobowych w adresie.

export const START_CARD_DISTANCES = ["5k", "10k", "hm", "marathon"] as const;
export type StartCardDistance = (typeof START_CARD_DISTANCES)[number];

export const START_CARD_DISTANCE_KM: Record<StartCardDistance, number> = {
  "5k": 5,
  "10k": 10,
  hm: 21.0975,
  marathon: 42.195,
};

export interface StartCardUrlState {
  distance: StartCardDistance;
  /** cel w sekundach; null = brak/niepoprawny */
  targetS: number | null;
  /** "HH:MM" albo null */
  startTime: string | null;
  fuel: boolean;
}

export const DEFAULT_START_CARD_STATE: StartCardUrlState = { distance: "hm", targetS: null, startTime: null, fuel: false };

const MAX_TARGET_S = 12 * 3600;
const MIN_TARGET_S = 600;

export function parseStartCardState(params: { get(name: string): string | null }): StartCardUrlState {
  const d = params.get("d");
  const distance = START_CARD_DISTANCES.includes(d as StartCardDistance) ? (d as StartCardDistance) : DEFAULT_START_CARD_STATE.distance;
  const tRaw = params.get("t");
  const t = tRaw !== null && /^\d{1,6}$/.test(tRaw) ? Number(tRaw) : null;
  const sRaw = params.get("s");
  const m = sRaw !== null ? /^([01]\d|2[0-3]):([0-5]\d)$/.exec(sRaw) : null;
  return {
    distance,
    targetS: t !== null && t >= MIN_TARGET_S && t <= MAX_TARGET_S ? t : null,
    startTime: m ? `${m[1]}:${m[2]}` : null,
    fuel: params.get("f") === "1",
  };
}

/** Zapis stanu do query string ("?d=…"); pomija puste wartości. */
export function serializeStartCardState(state: StartCardUrlState): string {
  const p = new URLSearchParams();
  p.set("d", state.distance);
  if (state.targetS !== null && state.targetS >= MIN_TARGET_S && state.targetS <= MAX_TARGET_S) p.set("t", String(Math.round(state.targetS)));
  if (state.startTime) p.set("s", state.startTime);
  if (state.fuel) p.set("f", "1");
  return `?${p.toString()}`;
}

/** Adres „Torby startowej” z dystansem startu (najdłuższy z 5 km, 10 km, półmaraton, maraton); null, gdy start ma tylko inne dystanse. */
export function startBagHref(distancesKm: readonly number[]): string | null {
  const known = START_CARD_DISTANCES.filter((d) => distancesKm.some((km) => Math.abs(km - START_CARD_DISTANCE_KM[d]) < 0.01));
  const longest = known.at(-1);
  return longest ? `/narzedzia/torba-startowa?d=${longest}` : null;
}

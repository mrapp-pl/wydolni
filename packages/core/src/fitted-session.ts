// A session of a level-based plan (level-plan.ts) with other kilometres: the repetitions, their rest and the paces stay,
// only the easy part gets longer or shorter. Read from the title and description the plan wrote. Pure functions, no I/O.

import { MIN_WARM_KM, shortenWarmUp, warmUpKm } from "./plan-paces";

/** Shortest easy start (km) of a run with a hard part inside. */
const MIN_EASY_KM = 1;

const number = (text: string) => Number(text.replace(",", "."));
const round1 = (km: number) => Math.round(km * 10) / 10;
const kmText = (km: number) => String(round1(km)).replace(".", ",");

export interface FittedSession {
  title: string | null;
  description: string | null;
  km: number;
}

/** `minKm` = the shortest distance that still holds the hard part with a short warm-up and cool-down. */
export type ResizedSession = { fits: true; title: string | null; description: string | null } | { fits: false; minKm: number };

const LEADING_KM = /^\d+(?:,\d+)? km(?=$| spokojnie|, w tym |, ostatnie )/;
const SPLIT = / ?Możesz go podzielić na dwa biegi: [^.]*\./;
/** Runs up to this long are not worth splitting in two (as in level-plan.ts). */
const SPLIT_FROM_KM = 15;

/** Km that a run named by its distance needs at least; null = not such a run. */
function minNamedRun(title: string): number | null {
  if (!LEADING_KM.test(title)) return null;
  const finish = /, ostatnie (\d+(?:,\d+)?) km/.exec(title);
  if (finish) return number(finish[1]!) + MIN_EASY_KM;
  const parts = /(\d+)×(\d+(?:,\d+)?) (km|m)\b/.exec(title);
  if (!parts) return 0;
  const reps = Number(parts[1]);
  const rep = number(parts[2]!) / (parts[3] === "m" ? 1000 : 1);
  // race-pace parts: 1 km easy after each; strides: a walk as long as the stride
  return title.includes(", w tym ") ? reps * (rep + 1) + MIN_EASY_KM : reps * rep * 2 + MIN_EASY_KM;
}

/** The session done on `km` kilometres; null = its text is not one the plan writes, so there is nothing to keep. */
export function resizeFittedSession(session: FittedSession, km: number): ResizedSession | null {
  const title = session.title?.trim() || null;
  const description = session.description;
  const min = title === null ? 0 : minNamedRun(title);
  if (min !== null) {
    if (km < min - 1e-9) return { fits: false, minKm: round1(min) };
    const first = Math.round(km * 0.6);
    const split = km > SPLIT_FROM_KM ? ` Możesz go podzielić na dwa biegi: ${first} i ${kmText(km - first)} km.` : "";
    return { fits: true, title: title && title.replace(LEADING_KM, `${kmText(km)} km`), description: description && description.replace(SPLIT, split) };
  }
  const warm = warmUpKm(description);
  if (warm === null) return null;
  const resized = shortenWarmUp(description, session.km - km);
  return resized === null ? { fits: false, minKm: round1(session.km - 2 * (warm - MIN_WARM_KM)) } : { fits: true, title, description: resized };
}

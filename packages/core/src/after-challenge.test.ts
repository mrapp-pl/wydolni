import { describe, expect, it } from "vitest";
import { AFTER_CHALLENGE_RACE_MIN_WORKOUTS, afterChallengeOptions } from "./after-challenge";
import { COUCH_CHALLENGE_SESSIONS } from "./couch-challenge";

const ids = (o: ReturnType<typeof afterChallengeOptions>) => o.map((x) => x.id);

describe("afterChallengeOptions", () => {
  it("przed ukończeniem wyzwania: pusto", () => {
    expect(afterChallengeOptions({ doneCount: 0 })).toEqual([]);
    expect(afterChallengeOptions({ doneCount: COUCH_CHALLENGE_SESSIONS - 1, workoutsLogged: 50 })).toEqual([]);
  });

  it("po ukończeniu, mało treningów w dzienniku: utrzymaj rytm + 5 km", () => {
    expect(ids(afterChallengeOptions({ doneCount: COUCH_CHALLENGE_SESSIONS }))).toEqual(["keep-routine", "first-5k"]);
    expect(ids(afterChallengeOptions({ doneCount: 12, workoutsLogged: AFTER_CHALLENGE_RACE_MIN_WORKOUTS - 1 }))).toEqual(["keep-routine", "first-5k"]);
  });

  it("po ukończeniu, ≥ 12 treningów: dochodzi wybór startu (3 opcje)", () => {
    expect(ids(afterChallengeOptions({ doneCount: 12, workoutsLogged: AFTER_CHALLENGE_RACE_MIN_WORKOUTS }))).toEqual(["keep-routine", "first-5k", "pick-race"]);
  });

  it("śmieciowe liczby traktuje jak zero", () => {
    expect(afterChallengeOptions({ doneCount: Number.NaN })).toEqual([]);
    expect(ids(afterChallengeOptions({ doneCount: 12, workoutsLogged: Number.NaN }))).toEqual(["keep-routine", "first-5k"]);
  });

  it("linki prowadzą do istniejących narzędzi", () => {
    const o = afterChallengeOptions({ doneCount: 12, workoutsLogged: 20 });
    expect(o.map((x) => x.href)).toEqual(["/plany/od-zera-do-5-km", "/plan-na-cel?dystans=5", "/starty"]);
    for (const x of o) expect(x.title.length).toBeGreaterThan(0);
  });
});

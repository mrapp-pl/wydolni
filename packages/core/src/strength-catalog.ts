// Strength exercise catalog (plan: docs/plans/strength-training.md §6, issue #1998).
// Not re-exported from the package index (72 entries would weigh on every page): import from "@wydolni/core/strength-catalog".
// A static list of common strength, core and mobility exercises with Polish names, English names and aliases the way
// coaches write them in spreadsheets. It only powers suggestions: free text stays allowed everywhere, and a
// prescription keeps the coach's own wording (`catalogKey` is optional).
import { normalizeSearchText } from "./search-text";

export type StrengthEquipment =
  | "barbell"
  | "dumbbell"
  | "kettlebell"
  | "machine"
  | "cable"
  | "band"
  | "bodyweight"
  | "other";

export type StrengthMuscleGroup =
  | "legs"
  | "glutes"
  | "posterior_chain"
  | "calves"
  | "chest"
  | "back"
  | "shoulders"
  | "arms"
  | "core"
  | "full_body"
  | "mobility";

export interface StrengthExercise {
  /** Stable key, never renamed (stored in `strength_prescriptions.catalog_key`). */
  key: string;
  namePl: string;
  nameEn: string;
  /** Other names coaches use: abbreviations, English or Polish variants. */
  aliases: readonly string[];
  /** Done one side at a time (reps written as `8+8`). */
  unilateral: boolean;
  equipment: readonly StrengthEquipment[];
  muscle: StrengthMuscleGroup;
}

const ex = (
  key: string,
  namePl: string,
  nameEn: string,
  muscle: StrengthMuscleGroup,
  equipment: readonly StrengthEquipment[],
  aliases: readonly string[] = [],
  unilateral = false,
): StrengthExercise => ({ key, namePl, nameEn, aliases, unilateral, equipment, muscle });

export const STRENGTH_EXERCISES: readonly StrengthExercise[] = [
  // Legs: squat and lunge patterns
  ex("back-squat", "Przysiad ze sztangą na plecach", "Back squat", "legs", ["barbell"], ["przysiad", "squat", "przysiad tylny"]),
  ex("front-squat", "Przysiad ze sztangą z przodu", "Front squat", "legs", ["barbell"], ["przysiad przedni"]),
  ex("goblet-squat", "Przysiad z hantlą lub kettlem (goblet)", "Goblet squat", "legs", ["dumbbell", "kettlebell"], ["goblet", "przysiad goblet"]),
  ex("box-squat", "Przysiad do skrzyni", "Box squat", "legs", ["barbell", "bodyweight"], ["przysiad na skrzynię"]),
  ex("bodyweight-squat", "Przysiad bez obciążenia", "Bodyweight squat", "legs", ["bodyweight"], ["air squat"]),
  ex("bulgarian-split-squat", "Przysiad bułgarski", "Bulgarian split squat", "legs", ["dumbbell", "bodyweight"], ["bułgar", "bss", "rear foot elevated split squat"], true),
  ex("split-squat", "Wykrok w miejscu", "Split squat", "legs", ["dumbbell", "bodyweight"], ["przysiad wykroczny"], true),
  ex("forward-lunge", "Wykrok w przód", "Forward lunge", "legs", ["dumbbell", "bodyweight"], ["wykroki", "lunge"], true),
  ex("reverse-lunge", "Wykrok w tył", "Reverse lunge", "legs", ["dumbbell", "bodyweight"], ["zakrok"], true),
  ex("walking-lunge", "Wykroki w marszu", "Walking lunge", "legs", ["dumbbell", "bodyweight"], ["chodzone wykroki"], true),
  ex("lateral-lunge", "Wykrok w bok", "Lateral lunge", "legs", ["dumbbell", "bodyweight"], ["side lunge"], true),
  ex("step-up", "Wejście na skrzynię", "Step-up", "legs", ["dumbbell", "bodyweight"], ["wchodzenie na skrzynię", "step up"], true),
  ex("leg-press", "Wypychanie nogami na suwnicy", "Leg press", "legs", ["machine"], ["leg press", "suwnica", "prasa"]),
  ex("single-leg-press", "Wypychanie jednonóż na suwnicy", "Single-leg press", "legs", ["machine"], ["leg press jednonóż", "suwnica jednonóż"], true),
  ex("leg-extension", "Prostowanie nóg na maszynie", "Leg extension", "legs", ["machine"], ["wyprosty nóg"]),
  ex("pistol-squat", "Przysiad na jednej nodze (pistolet)", "Pistol squat", "legs", ["bodyweight"], ["pistol", "pistolet"], true),
  ex("wall-sit", "Krzesełko przy ścianie", "Wall sit", "legs", ["bodyweight"], ["krzesełko"]),
  // Posterior chain and glutes
  ex("deadlift", "Martwy ciąg", "Deadlift", "posterior_chain", ["barbell"], ["mc", "martwy ciąg klasyczny"]),
  ex("romanian-deadlift", "Rumuński martwy ciąg", "Romanian deadlift", "posterior_chain", ["barbell", "dumbbell"], ["rdl", "rumuński", "martwy ciąg na prostych nogach"]),
  ex("single-leg-rdl", "Rumuński martwy ciąg na jednej nodze", "Single-leg Romanian deadlift", "posterior_chain", ["dumbbell", "kettlebell", "bodyweight"], ["sl rdl", "rdl jednonóż", "martwy ciąg jednonóż"], true),
  ex("trap-bar-deadlift", "Martwy ciąg z trap bar", "Trap bar deadlift", "posterior_chain", ["barbell"], ["trap bar", "hex bar"]),
  ex("good-morning", "Skłon ze sztangą (good morning)", "Good morning", "posterior_chain", ["barbell"], ["good morning", "dzień dobry"]),
  ex("kettlebell-swing", "Swing kettlebell", "Kettlebell swing", "posterior_chain", ["kettlebell"], ["swing", "wymachy kettlem"]),
  ex("hip-thrust", "Hip thrust", "Hip thrust", "glutes", ["barbell", "machine"], ["wypychanie bioder", "unoszenie bioder ze sztangą"]),
  ex("single-leg-hip-thrust", "Hip thrust na jednej nodze", "Single-leg hip thrust", "glutes", ["bodyweight", "dumbbell"], ["hip thrust jednonóż"], true),
  ex("glute-bridge", "Mostek biodrowy", "Glute bridge", "glutes", ["bodyweight", "band"], ["most biodrowy", "unoszenie bioder"]),
  ex("single-leg-glute-bridge", "Mostek biodrowy na jednej nodze", "Single-leg glute bridge", "glutes", ["bodyweight"], ["mostek jednonóż"], true),
  ex("nordic-curl", "Nordic curl (opadanie w przód)", "Nordic hamstring curl", "posterior_chain", ["bodyweight"], ["nordic", "nordyki", "nordic hamstring"]),
  ex("leg-curl", "Uginanie nóg na maszynie", "Leg curl", "posterior_chain", ["machine"], ["uginanie nóg", "hamstring curl"]),
  ex("back-extension", "Wyprosty tułowia na ławce rzymskiej", "Back extension", "posterior_chain", ["machine", "bodyweight"], ["ławka rzymska", "hyperextension"]),
  ex("clamshell", "Muszelka (clamshell)", "Clamshell", "glutes", ["band", "bodyweight"], ["clamshells", "muszelki"], true),
  ex("monster-walk", "Chód z gumą (monster walk)", "Monster walk", "glutes", ["band"], ["band walk", "chód boczny z gumą"]),
  ex("copenhagen-plank", "Deska kopenhaska", "Copenhagen plank", "core", ["bodyweight"], ["copenhagen", "kopenhaga", "przywodziciele deska"], true),
  // Calves and feet
  ex("standing-calf-raise", "Wspięcia na palce stojąc", "Standing calf raise", "calves", ["bodyweight", "dumbbell", "machine"], ["wspięcia na palce", "calf raise", "łydki"]),
  ex("single-leg-calf-raise", "Wspięcia na palce na jednej nodze", "Single-leg calf raise", "calves", ["bodyweight", "dumbbell"], ["wspięcia jednonóż"], true),
  ex("seated-calf-raise", "Wspięcia na palce siedząc", "Seated calf raise", "calves", ["machine", "dumbbell"], ["łydki siedząc", "płaszczkowaty"]),
  ex("tibialis-raise", "Unoszenie stóp (mięsień piszczelowy)", "Tibialis raise", "calves", ["bodyweight"], ["tib raise", "piszczelowy"]),
  // Upper body: push
  ex("bench-press", "Wyciskanie sztangi na ławce płaskiej", "Bench press", "chest", ["barbell"], ["wyciskanie na ławce", "bench"]),
  ex("dumbbell-bench-press", "Wyciskanie hantli na ławce", "Dumbbell bench press", "chest", ["dumbbell"], ["wyciskanie hantli"]),
  ex("push-up", "Pompki", "Push-up", "chest", ["bodyweight"], ["pompka", "push up"]),
  ex("overhead-press", "Wyciskanie nad głowę", "Overhead press", "shoulders", ["barbell", "dumbbell"], ["ohp", "wyciskanie żołnierskie", "military press"]),
  ex("landmine-press", "Wyciskanie landmine", "Landmine press", "shoulders", ["barbell"], ["landmine"], true),
  ex("dip", "Pompki na poręczach", "Dip", "arms", ["bodyweight"], ["dipy", "poręcze"]),
  ex("lateral-raise", "Unoszenie hantli bokiem", "Lateral raise", "shoulders", ["dumbbell", "cable"], ["wznosy bokiem"]),
  // Upper body: pull
  ex("pull-up", "Podciąganie na drążku", "Pull-up", "back", ["bodyweight"], ["podciąganie", "pull up", "chin-up"]),
  ex("lat-pulldown", "Ściąganie drążka wyciągu górnego", "Lat pulldown", "back", ["cable", "machine"], ["ściąganie drążka", "wyciąg górny"]),
  ex("barbell-row", "Wiosłowanie sztangą", "Barbell row", "back", ["barbell"], ["wiosłowanie w opadzie"]),
  ex("dumbbell-row", "Wiosłowanie hantlą jednorącz", "One-arm dumbbell row", "back", ["dumbbell"], ["wiosłowanie hantlą"], true),
  ex("seated-cable-row", "Przyciąganie linki wyciągu dolnego siedząc", "Seated cable row", "back", ["cable"], ["wyciąg dolny", "przyciąganie linki"]),
  ex("inverted-row", "Podciąganie australijskie", "Inverted row", "back", ["bodyweight"], ["australijskie", "wiosłowanie odwrócone"]),
  ex("face-pull", "Face pull", "Face pull", "shoulders", ["cable", "band"], ["przyciąganie do twarzy"]),
  ex("biceps-curl", "Uginanie ramion z hantlami", "Biceps curl", "arms", ["dumbbell", "barbell", "cable"], ["biceps", "uginanie ramion"]),
  // Core
  ex("plank", "Deska", "Plank", "core", ["bodyweight"], ["plank", "deska przodem"]),
  ex("side-plank", "Deska bokiem", "Side plank", "core", ["bodyweight"], ["deska boczna"], true),
  ex("pallof-press", "Pallof press", "Pallof press", "core", ["cable", "band"], ["pallof", "antyrotacja"], true),
  ex("dead-bug", "Dead bug", "Dead bug", "core", ["bodyweight"], ["martwy robak", "deadbug"]),
  ex("bird-dog", "Bird dog", "Bird dog", "core", ["bodyweight"], ["ptak-pies", "klęk podparty naprzemienny"]),
  ex("hanging-knee-raise", "Unoszenie kolan w zwisie", "Hanging knee raise", "core", ["bodyweight"], ["unoszenie nóg w zwisie", "hanging leg raise"]),
  ex("ab-wheel-rollout", "Kółko do brzucha (rollout)", "Ab wheel rollout", "core", ["other"], ["rollout", "kółko"]),
  ex("russian-twist", "Skręty rosyjskie", "Russian twist", "core", ["bodyweight", "dumbbell"], ["russian twist"]),
  ex("suitcase-carry", "Spacer z ciężarem w jednej ręce", "Suitcase carry", "core", ["dumbbell", "kettlebell"], ["suitcase carry", "spacer walizkowy"], true),
  // Full body and carries
  ex("farmers-walk", "Spacer farmera", "Farmer's walk", "full_body", ["dumbbell", "kettlebell"], ["farmer walk", "spacer z hantlami"]),
  ex("sled-push", "Pchanie sanek", "Sled push", "full_body", ["other"], ["sanki", "prowler"]),
  ex("box-jump", "Wskoki na skrzynię", "Box jump", "legs", ["bodyweight"], ["wskoki", "box jump"]),
  ex("broad-jump", "Skok w dal z miejsca", "Broad jump", "legs", ["bodyweight"], ["skok w dal obunóż"]),
  ex("pogo-jumps", "Podskoki pogo", "Pogo jumps", "calves", ["bodyweight"], ["pogo", "skipy na sprężynie"]),
  ex("medicine-ball-slam", "Rzut piłką lekarską o podłogę", "Medicine ball slam", "full_body", ["other"], ["slam", "piłka lekarska"]),
  // Mobility
  ex("hip-flexor-stretch", "Rozciąganie zginaczy biodra w klęku", "Kneeling hip flexor stretch", "mobility", ["bodyweight"], ["zginacze biodra", "rozciąganie biodra"], true),
  ex("worlds-greatest-stretch", "Najlepsze rozciąganie świata", "World's greatest stretch", "mobility", ["bodyweight"], ["wgs", "world's greatest"], true),
  ex("ninety-ninety", "Pozycja 90/90 dla bioder", "90/90 hip switch", "mobility", ["bodyweight"], ["90/90", "90-90"]),
  ex("ankle-mobility", "Mobilizacja stawu skokowego przy ścianie", "Knee-to-wall ankle mobility", "mobility", ["bodyweight"], ["kostka", "knee to wall", "staw skokowy"], true),
  ex("cat-cow", "Koci grzbiet", "Cat-cow", "mobility", ["bodyweight"], ["kot-krowa", "cat cow"]),
];

const BY_KEY = new Map(STRENGTH_EXERCISES.map((e) => [e.key, e]));

/** Catalog entry by key (null for unknown keys — free-text exercises have no key). */
export function exerciseByKey(key: string | null | undefined): StrengthExercise | null {
  if (!key) return null;
  return BY_KEY.get(key) ?? null;
}

interface Indexed {
  exercise: StrengthExercise;
  names: string[]; // normalised: Polish name first, then English name, then aliases
}

const INDEX: Indexed[] = STRENGTH_EXERCISES.map((exercise) => ({
  exercise,
  names: [exercise.namePl, exercise.nameEn, ...exercise.aliases].map(normalizeSearchText),
}));

/**
 * Suggestions for the exercise field (diacritics- and case-insensitive). Ranking: exact name or alias, then a name
 * starting with the query, then a word starting with the query, then a substring. Every query word must match.
 */
export function suggestExercises(query: string, limit = 8): StrengthExercise[] {
  const q = normalizeSearchText(query);
  if (q.length === 0 || limit <= 0) return [];
  const words = q.split(" ");
  const scored: Array<{ exercise: StrengthExercise; score: number; order: number }> = [];
  INDEX.forEach(({ exercise, names }, order) => {
    let best = 0;
    for (const name of names) {
      if (!words.every((w) => name.includes(w))) continue;
      let score = 1;
      if (name === q) score = 4;
      else if (name.startsWith(q)) score = 3;
      else if (name.split(/[\s(),/-]+/).some((part) => part.startsWith(words[0] ?? q))) score = 2;
      if (score > best) best = score;
    }
    if (best > 0) scored.push({ exercise, score: best, order });
  });
  scored.sort((a, b) => b.score - a.score || a.order - b.order);
  return scored.slice(0, limit).map((s) => s.exercise);
}

/** The catalog entry whose name or alias equals the text exactly (after normalisation), for linking free text. */
export function matchExercise(text: string): StrengthExercise | null {
  const q = normalizeSearchText(text);
  if (q.length === 0) return null;
  return INDEX.find(({ names }) => names.includes(q))?.exercise ?? null;
}

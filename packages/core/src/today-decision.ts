// „Nie chce mi się” (#1275): decyzja na dziś z trzech szybkich odpowiedzi — ile mam czasu, jaka energia, pogoda.
// Liczy jawna tabela poniżej (nie AI); nic nie jest zapisywane. Teksty bez moralizowania i bez słów medycznych:
// dzień wolny to też dobra decyzja. Domyślnie (nieznana odpowiedź) wariant najłagodniejszy: krótki spacer.

export type TimeAvailable = "none" | "short" | "medium" | "long"; // brak / 10–20 min / 20–45 min / 45 min i więcej
export type EnergyLevel = "low" | "ok" | "high";
export type WeatherLevel = "good" | "bad";

export type DecisionKind = "full" | "minimum" | "walk" | "rest";

export interface TodayDecision {
  kind: DecisionKind;
  /** proponowana długość w minutach; 0 dla dnia wolnego, null dla „pełnego treningu” (długość z planu) */
  minutes: number | null;
  /** jedno zdanie PL, bez presji */
  message: string;
}

export const TIME_OPTIONS: readonly TimeAvailable[] = ["none", "short", "medium", "long"];
export const ENERGY_OPTIONS: readonly EnergyLevel[] = ["low", "ok", "high"];
export const WEATHER_OPTIONS: readonly WeatherLevel[] = ["good", "bad"];

const MESSAGES: Record<DecisionKind, string> = {
  full: "Masz czas i siłę — zrób dzisiejszy trening z planu.",
  minimum: "Wystarczy wersja minimum: 10 minut spokojnego truchtu. Liczy się sam ruch.",
  walk: "Dziś spacer — 15–20 minut w swoim tempie. To też się liczy.",
  rest: "Dziś dzień wolny i to dobra decyzja. Wracasz, gdy będzie na to ochota.",
};

const MINUTES: Record<DecisionKind, number | null> = { full: null, minimum: 10, walk: 20, rest: 0 };

const K = (time: TimeAvailable, energy: EnergyLevel, weather: WeatherLevel) => `${time}/${energy}/${weather}`;

/** Jawna tabela decyzji: 4 czasy × 3 poziomy energii × 2 pogody = 24 kombinacje. */
export const DECISION_TABLE: Readonly<Record<string, DecisionKind>> = (() => {
  const table: Record<string, DecisionKind> = {};
  for (const time of TIME_OPTIONS) {
    for (const energy of ENERGY_OPTIONS) {
      for (const weather of WEATHER_OPTIONS) {
        let kind: DecisionKind;
        if (time === "none") kind = "rest";
        else if (energy === "low") kind = weather === "good" ? "walk" : "rest";
        else if (time === "short") kind = "minimum";
        else if (energy === "high") kind = "full";
        else kind = weather === "good" ? "full" : "minimum";
        table[K(time, energy, weather)] = kind;
      }
    }
  }
  return table;
})();

const isOneOf = <T extends string>(options: readonly T[], value: unknown): value is T =>
  typeof value === "string" && (options as readonly string[]).includes(value);

/** Decyzja na dziś. Nieznane odpowiedzi → najłagodniejszy wariant (spacer), nigdy wyjątek. */
export function todayDecision(time: TimeAvailable, energy: EnergyLevel, weather: WeatherLevel): TodayDecision {
  const valid = isOneOf(TIME_OPTIONS, time) && isOneOf(ENERGY_OPTIONS, energy) && isOneOf(WEATHER_OPTIONS, weather);
  const kind: DecisionKind = valid ? DECISION_TABLE[K(time, energy, weather)]! : "walk";
  return { kind, minutes: MINUTES[kind], message: MESSAGES[kind] };
}

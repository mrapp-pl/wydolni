// Narzędzia asystenta: „model wybiera, kod liczy”. Model nie liczy temp, stref, prognoz ani kalorii — woła
// narzędzie, a wynik liczy @wydolni/core (te same funkcje co kalkulatory i profil w aplikacji).
// Wejście od modelu to granica systemu: każde przechodzi przez Zod, błędne wraca do modelu jako błąd narzędzia.

import { z } from "zod";
import { PREDICTION_RANGE_KM, solvePaceTimeDistance } from "@wydolni/core/calculators";
import { dailyEnergy } from "@wydolni/core/nutrition";
import { PACE_COEFFICIENTS, PACE_ZONES, t10kFromResult, trainingPaces } from "@wydolni/core/paces";
import { predictRace } from "@wydolni/core/predict";
import { formatDuration, formatPace, parseDuration } from "@wydolni/core/time";
import { resolveHrZones } from "@wydolni/core/zones";

export type ToolResult = { ok: boolean; content: string };

export interface AssistantTool {
  name: string;
  description: string;
  /** JSON Schema wejścia (generowany z Zod — jedno źródło prawdy). */
  inputSchema: Record<string, unknown>;
  run(input: unknown): ToolResult;
}

const clock = z
  .string()
  .trim()
  .min(1)
  .max(12)
  .describe('Czas albo tempo jako "mm:ss" lub "h:mm:ss", np. "48:30" albo "1:45:10".');

class ToolInputError extends Error {}

function seconds(value: string, field: string): number {
  const parsed = parseDuration(value);
  if (parsed === null || !(parsed > 0)) throw new ToolInputError(`Pole „${field}”: podaj czas jako mm:ss albo h:mm:ss.`);
  return parsed;
}

const round = (value: number, digits = 0) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

/** JSON Schema bez pola `$schema` — dostawca oczekuje samego opisu obiektu. */
function jsonSchema(schema: z.ZodType): Record<string, unknown> {
  const { $schema: _dialect, ...rest } = z.toJSONSchema(schema) as Record<string, unknown>;
  void _dialect;
  return rest;
}

function define<S extends z.ZodType>(
  name: string,
  description: string,
  schema: S,
  compute: (input: z.infer<S>) => unknown,
): AssistantTool {
  return {
    name,
    description,
    inputSchema: jsonSchema(schema),
    run(input) {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        const where = parsed.error.issues.map((issue) => issue.path.join(".") || "wejście").join(", ");
        return { ok: false, content: `Niepoprawne dane wejściowe (${where}).` };
      }
      try {
        return { ok: true, content: JSON.stringify(compute(parsed.data)) };
      } catch (error) {
        if (error instanceof ToolInputError) return { ok: false, content: error.message };
        throw error;
      }
    },
  };
}

const paceTimeDistance = define(
  "tempo_czas_dystans",
  "Liczy trzecią wartość z dwóch: tempo (min/km), czas albo dystans. Używaj zawsze, gdy trzeba podać tempo z czasu i dystansu, czas na dystansie przy danym tempie albo dystans z czasu i tempa.",
  z.object({
    szukane: z.enum(["tempo", "czas", "dystans"]).describe("Która wartość ma zostać policzona."),
    dystans_km: z.number().positive().max(1000).optional().describe("Dystans w kilometrach."),
    czas: clock.optional(),
    tempo: clock.optional().describe('Tempo na kilometr jako "m:ss", np. "5:15".'),
  }),
  (input) => {
    const solveFor = ({ tempo: "pace", czas: "time", dystans: "distance" } as const)[input.szukane];
    const result = solvePaceTimeDistance({
      solveFor,
      distanceKm: input.dystans_km ?? null,
      timeSeconds: input.czas ? seconds(input.czas, "czas") : null,
      paceSecPerKm: input.tempo ? seconds(input.tempo, "tempo") : null,
    });
    if (!result) throw new ToolInputError("Podaj dwie z trzech wartości: dystans_km, czas, tempo.");
    return {
      tempo_min_km: formatPace(result.paceSecPerKm),
      czas: formatDuration(result.timeSeconds),
      dystans_km: round(result.distanceKm, 2),
      predkosc_km_h: round(result.speedKmh, 1),
    };
  },
);

const trainingPacesTool = define(
  "tempa_treningowe",
  "Tempa treningowe stref (E, L, Z2, Q, THM, T10K, T5K, I, R) z wyniku na 5 km, 10 km albo w półmaratonie. Używaj zawsze, gdy podajesz tempo treningu albo oceniasz, czy trening był w dobrej strefie.",
  z.object({
    dystans: z.enum(["5k", "10k", "hm"]).describe("Dystans wyniku: 5 km, 10 km albo półmaraton."),
    czas: clock,
  }),
  (input) => {
    const t10k = t10kFromResult({ kind: input.dystans, timeSeconds: seconds(input.czas, "czas") });
    if (t10k === null) throw new ToolInputError("Nie da się policzyć tempa z tego wyniku.");
    const paces = trainingPaces(t10k);
    return {
      tempo_10_km: formatPace(t10k),
      strefy: PACE_ZONES.map((zone) => {
        const coefficient = PACE_COEFFICIENTS[zone];
        const range = paces[zone];
        return {
          strefa: zone,
          nazwa: coefficient.label,
          tempo_min_km: range.fast === range.slow ? formatPace(range.fast) : `${formatPace(range.fast)}–${formatPace(range.slow)}`,
          procent_hrmax: coefficient.hrmaxPct ? { od: coefficient.hrmaxPct.min, do: coefficient.hrmaxPct.max } : null,
          rpe: coefficient.rpe.min === coefficient.rpe.max ? `${coefficient.rpe.min}` : `${coefficient.rpe.min}–${coefficient.rpe.max}`,
        };
      }),
    };
  },
);

const predictionTool = define(
  "prognoza_wyniku",
  "Prognoza czasu na innym dystansie z aktualnego wyniku (dwie metody: Riegel i wzór Danielsa–Gilberta; wynik to przedział). Działa dla dystansów od 1,5 km do maratonu, bez korekty na przewyższenie i pogodę.",
  z.object({
    dystans_km: z.number().positive().describe("Dystans znanego wyniku w km, np. 10 albo 21.0975."),
    czas: clock,
    cel_km: z.number().positive().describe("Dystans, dla którego ma powstać prognoza, w km."),
  }),
  (input) => {
    const { min, max } = PREDICTION_RANGE_KM;
    if (input.dystans_km < min || input.dystans_km > max || input.cel_km < min || input.cel_km > max) {
      throw new ToolInputError(`Prognoza działa dla dystansów od ${min} do ${max} km.`);
    }
    const prediction = predictRace(seconds(input.czas, "czas"), input.dystans_km, input.cel_km);
    if (!prediction) throw new ToolInputError("Nie da się policzyć prognozy z tego wyniku.");
    return {
      przedzial_czasu: `${formatDuration(prediction.range.fast)}–${formatDuration(prediction.range.slow)}`,
      przedzial_tempa_min_km: `${formatPace(prediction.range.fast / input.cel_km)}–${formatPace(prediction.range.slow / input.cel_km)}`,
      riegel: formatDuration(prediction.riegel),
      wzor_danielsa: formatDuration(prediction.formula),
    };
  },
);

const hrZonesTool = define(
  "strefy_tetna",
  "Strefy tętna (uderzenia na minutę) z tętna progowego LTHR albo z tętna maksymalnego. LTHR ma pierwszeństwo; brakujące strefy uzupełnia HRmax. Używaj zawsze, gdy podajesz granice stref tętna.",
  z.object({
    hrmax: z.number().int().min(100).max(240).optional().describe("Tętno maksymalne."),
    lthr: z.number().int().min(80).max(230).optional().describe("Tętno progowe (LTHR)."),
  }),
  (input) => {
    const set = resolveHrZones({ hrmax: input.hrmax, lthr: input.lthr });
    if (!set) throw new ToolInputError("Podaj hrmax albo lthr.");
    return {
      zrodlo: set.source === "lthr" ? "tętno progowe (LTHR)" : set.source === "lab" ? "badanie" : "tętno maksymalne",
      strefy: set.zones.map((zone) => ({ strefa: zone.code, nazwa: PACE_COEFFICIENTS[zone.code].label, od: zone.min, do: zone.max })),
    };
  },
);

const energyTool = define(
  "zapotrzebowanie_energii",
  "Dzienne zapotrzebowanie energetyczne w kcal: przemiana podstawowa (Mifflin–St Jeor), baza, kroki i bieg. Używaj zawsze, gdy podajesz kalorie; nie podawaj celu poniżej wyniku bez decyzji trenera.",
  z.object({
    plec: z.enum(["kobieta", "mezczyzna"]),
    masa_kg: z.number().min(25).max(250),
    wzrost_cm: z.number().min(120).max(230),
    wiek: z.number().int().min(10).max(100),
    kroki: z.number().int().min(0).max(100000).optional().describe("Kroki w ciągu dnia poza biegiem."),
    bieg_km: z.number().min(0).max(300).optional().describe("Kilometry biegu tego dnia."),
  }),
  (input) => {
    const energy = dailyEnergy(
      { sex: input.plec === "kobieta" ? "female" : "male", weightKg: input.masa_kg, heightCm: input.wzrost_cm, ageYears: input.wiek },
      { steps: input.kroki ?? 0, runs: input.bieg_km ? [{ distanceKm: input.bieg_km }] : [] },
    );
    return {
      przemiana_podstawowa_kcal: round(energy.bmr),
      baza_kcal: round(energy.base),
      kroki_kcal: round(energy.neat),
      bieg_kcal: round(energy.run),
      razem_kcal: round(energy.tdee),
    };
  },
);

export const ASSISTANT_TOOLS: readonly AssistantTool[] = [paceTimeDistance, trainingPacesTool, predictionTool, hrZonesTool, energyTool];

/** Uruchamia narzędzie po nazwie. Nieznana nazwa to błąd narzędzia (model mógł ją zmyślić), nie wyjątek. */
export function runAssistantTool(name: string, input: unknown): ToolResult {
  const tool = ASSISTANT_TOOLS.find((candidate) => candidate.name === name);
  return tool ? tool.run(input) : { ok: false, content: `Nie ma narzędzia „${name}”.` };
}

import "server-only";
import { z } from "zod";
import { readLimited } from "@wydolni/core/body-limit";
import { clientKey, createRateLimiter } from "@wydolni/core/rate-limit";
import { encodeWorkoutFit } from "@wydolni/core/workout-fit";
import { isValidWorkout, WORKOUT_LIMITS, type Workout } from "@wydolni/core/workout";

// Trening na zegarek: kroki policzone w przeglądarce (@wydolni/core/workout) → plik FIT workout.
// Kodowanie FIT tylko tutaj — licencja Garmin FIT SDK (pkt 2c) nie pozwala wysyłać SDK do przeglądarki.
// Plik powstaje w pamięci, nie jest zapisywany ani logowany (cele tętna to dane o zdrowiu).

const duration = z.discriminatedUnion("type", [
  z.object({ type: z.literal("distance"), meters: z.number().positive().max(WORKOUT_LIMITS.maxDistanceM) }),
  z.object({ type: z.literal("time"), seconds: z.number().positive().max(WORKOUT_LIMITS.maxTimeS) }),
  z.object({ type: z.literal("open") }),
]);

const target = z.discriminatedUnion("type", [
  z.object({ type: z.literal("pace"), fastSecPerKm: z.number().min(120).max(1200), slowSecPerKm: z.number().min(120).max(1200) }),
  z.object({ type: z.literal("hr"), low: z.number().int().min(40).max(230), high: z.number().int().min(40).max(230) }),
  z.object({ type: z.literal("open") }),
]);

const step = z.object({
  kind: z.literal("step"),
  intensity: z.enum(["warmup", "active", "recovery", "cooldown", "rest"]),
  duration,
  target,
  name: z.string().max(60).optional(),
});

const workoutSchema = z.object({
  name: z.string().min(1).max(80),
  steps: z
    .array(
      z.discriminatedUnion("kind", [
        step,
        z.object({ kind: z.literal("repeat"), count: z.number().int().min(1).max(WORKOUT_LIMITS.maxRepeat), steps: z.array(step).min(1).max(10) }),
      ]),
    )
    .min(1)
    .max(WORKOUT_LIMITS.maxSteps),
});

// Trasa publiczna: 30 plików na minutę na adres (klucza nie logujemy).
const limiter = createRateLimiter({ limit: 30, windowMs: 60_000 });

const MAX_BODY_BYTES = 32 * 1024;

export async function POST(request: Request) {
  if (!limiter.allow(clientKey(request.headers), Date.now())) {
    return Response.json({ error: "RATE_LIMITED" }, { status: 429, headers: { "Retry-After": "60" } });
  }
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BODY_BYTES) return Response.json({ error: "TOO_BIG" }, { status: 413 });
  // Content-Length bywa nieobecny (chunked) — limit pilnujemy w trakcie czytania, nie po wczytaniu całości.
  const raw = await readLimited(request.body, MAX_BODY_BYTES);
  if (!raw) return Response.json({ error: "TOO_BIG" }, { status: 413 });

  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(raw));
  } catch {
    return Response.json({ error: "INVALID" }, { status: 400 });
  }
  const parsed = workoutSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "INVALID" }, { status: 400 });
  const workout: Workout = parsed.data;
  if (!isValidWorkout(workout)) return Response.json({ error: "INVALID" }, { status: 400 });

  const bytes = encodeWorkoutFit(workout, { timeCreated: new Date() });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "content-type": "application/vnd.ant.fit",
      "content-disposition": 'attachment; filename="trening.fit"',
      "cache-control": "no-store",
    },
  });
}

# Generic health-data JSON shape

Pure-logic layer for importing workouts, steps, sleep, resting HR, HRV and weight from a generic JSON file
(Health Connect / HealthKit exports converted by the user or a future native bridge). No native package,
no network, nothing leaves the device. Data from Strava is rejected.

Code: `packages/core/src/health-json.ts` (`parseHealthJson`, shape check) → `health-import.ts` (`mapHealthRecords`,
units, plausibility ranges, deduplication).

## Document

```json
{
  "source": "health_connect",
  "records": [
    { "kind": "steps", "id": "s-1", "start": "2026-12-01T08:00:00Z", "end": "2026-12-01T09:00:00Z", "count": 1200 }
  ]
}
```

A bare array of records works as well; then each item carries its own `source` or the caller passes a default.
`source` is one of `apple_health`, `health_connect`, `garmin_export`. Up to 200 000 records per document.

## Records

| kind | fields |
|---|---|
| `workout` | `sport`, `start`, `end`, optional `distanceM`, `avgHr` |
| `steps` | `start`, `end`, `count` |
| `sleep` | `start`, `end` (one session) |
| `resting_hr` | `at`, `bpm` |
| `hrv` | `at`, `ms` |
| `weight` | `at`, `value`, `unit` (`kg`, `lb` or `g`) |

Every record needs a non-empty `id`. Times are ISO 8601 with a zone. Numbers must be JSON numbers (strings are refused).

## Results and rejections

`parseHealthJson` returns `records` plus `invalid` items (`not_object`, `bad_kind`, `bad_source`, `bad_id`, `bad_field`,
`bad_unit`); a document of the wrong shape or too large returns an `error` and no records.
`mapHealthRecords` then drops, with a reason: duplicates (same source and id), `strava_not_allowed`, bad time ranges and
implausible values (`HEALTH_LIMITS`: weight 20–300 kg, resting HR 25–130, HRV 5–300 ms, and so on). Weight in lb or g is
converted to kg (rounded to 0.1). Several records in one day: steps and sleep are summed, the latest weight / HR / HRV wins;
the day is the Europe/Warsaw local day (sleep belongs to the day of waking).

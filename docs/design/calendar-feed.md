# Subscribable calendar feed (design note)

Status: proposal. The core builder exists (`buildFeed` in `packages/core/src/ical.ts`); the endpoint does **not**. Issue #1153, direction #1130 (P3).

## What the user gets
Add one URL to Google or Apple Calendar once; planned workouts and saved races then appear and update on their own, with no file re-import.

## Builder contract (done)
- `buildFeed(events, { name })` is pure and deterministic: same events, same bytes, in any input order (sorted by date, then UID).
- UID is stable (`<record id>@wydolni.app`). `SEQUENCE` and `DTSTAMP`/`LAST-MODIFIED` come from the record (`sequence`, `updatedAt`), never from the clock, so an edited record replaces its calendar entry and an unchanged one does not look modified.
- Calendar header carries `X-WR-CALNAME`, `REFRESH-INTERVAL` and `X-PUBLISHED-TTL` (6 h). Clients poll at their own pace; Google may take many hours.
- Timed events use `TZID=Europe/Warsaw` with a `VTIMEZONE`; all-day events use `VALUE=DATE`. Lines are folded at 75 octets and text is escaped.

## What the endpoint would need (not built)
1. **A secret per user.** Calendar clients cannot send an auth header, so the URL itself is the credential, e.g. `/api/calendar/<token>.ics`. Token: 32 random bytes, base64url, shown once, stored **hashed**; user can rotate or revoke it; revoked or unknown tokens return 404 with no detail.
2. **Storage for the token hash** — a new table or column, i.e. a migration.
3. **A route under `app/api/`.** It reads plan days and saved races for the token's owner using a server-side client, builds events, and returns `text/calendar` with `Cache-Control: private, max-age=900`. Rate-limit per token and per IP.
4. **Content scope.** Only plan and race titles and dates. No nutrition, weight, sleep, HR/HRV or Strava-derived data (health data must not sit behind an unauthenticated URL; Strava data never leaves the owner's session). Workout descriptions stay generic.
5. **Logging.** The token must never be logged (strip it from access-log paths).

## Owner decisions needed
- **Migration** for token hash storage (every migration is an owner decision).
- **`app/api/` route** (high-risk path per team rules).
- Confirm the content scope in point 4 and that a bearer-in-URL token is acceptable for this limited, non-health data.
- Whether the feed is opt-in per user (recommended: off until the user creates a link).

Until these are decided, the builder is unused by the app.

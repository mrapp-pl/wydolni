# 005 — Offline write queue (outbox) for signed-in users — DRAFT

- **Date:** 2026-12-16
- **Status:** draft, waiting for the owner's decision (issue #2154, `owner-decision`). Nothing here is merged or switched on.
- **Prototype:** branch `claude/2154-offline-queue-core` (core model `packages/core/src/sync-queue.ts`, data wrapper
  `packages/data/src/sync-queue.ts`, phone/web wiring). Not opened as a PR.

## Context
When a user is signed in, every write goes straight to Supabase. Without signal (a gym in a basement, a run, a train) a
meal, weight entry or strength set fails to save and is lost unless retyped. #1763 ("saved on this phone" marker)
needs a pending state, and today there is none.

A queue changes where signed-in users' data lives: entries made offline, including health data (meals, weight, sleep,
HR), stay on the device until they reach the account. That is a change of data handling, so it is the owner's
decision, and it needs this record first.

## What the prototype does
- Writes that fail for lack of connection are stored on the device in one queue per account
  (`wydolni:sync-queue:v1:<user id>`) and replayed in order. While something waits, new writes queue behind it.
- Screens show queued rows at once (`pendingSync` flag). On the phone they show "zapisane w telefonie", and the
  refresh line shows "W kolejce do zapisu: N".
- Replay runs on app foreground, pull-to-refresh and the next save. On the web it also runs on `online` and when the tab
  becomes visible.
- Permanent refusals (RLS, validation) are dropped and reported on the phone. Replay stops when another account
  (or nobody) is signed in. The device-to-account migration bypasses the queue. The queue is never part of the JSON
  export, and "delete all data on this device" removes it.

## Open problems (must be decided before anything ships)
1. **Duplicates without a client id.** The server assigns ids on insert (`enforce_server_defaults`). If a request
   reaches the server but the response is lost (timeout, "Failed to fetch" after commit), the op stays queued and
   replay inserts the row again. Only tables with a natural unique key are protected. Options:
   a) Let the client generate the row id and accept it on insert. This needs a change to `enforce_server_defaults`,
      i.e. a migration. The server keeps rejecting ids that already exist, so a replay is idempotent. **Recommended.**
   b) An idempotency key column per table. Also a migration, with more columns.
   c) Accept rare duplicates and let the existing duplicate finder show them. No migration, but the data is wrong.
2. **`23505` on per-day tables.** `water_days`, `wellness_days` and `nutrition_days` have one row per user and day. An
   offline insert for a day that already has a row from another device hits `23505`. The prototype calls that
   "already saved" and drops it, although the values may differ. With 1a), `23505` would mean "already saved" only
   when the ids match. Otherwise the op should become an update of the existing day (last write wins) or a
   reported conflict.
3. **Behaviour after sign-out.** The queue stays on the device under the account's id. It is sent on the next sign-in
   to the same account and never sent with another account's session. Until then, health data of a signed-out account
   stays on the device. Options:
   a) Keep it and send it on the next sign-in. Nothing is lost, but data stays on a possibly shared device.
   b) Ask at sign-out: "N entries were not sent — send later / delete".
   c) Delete it at sign-out. Data is lost.
   **Recommended: b)**, with a) as the default when the app is closed without signing out.
4. **Web without a refusal message.** The web wiring has no `onDropped` / pending count, so a refused offline write
   disappears silently on the web. Either add the same message and badge to the panel, or keep the queue phone-only
   at first. **Recommended:** phone-only first, since that is where offline happens.
5. **Reads offline.** There is no read cache: a screen opened offline still shows "Bez połączenia". A read cache would
   keep more health data on the device and is out of scope.

## Decision
Not taken. The owner chooses 1–4 (or rejects the queue). Until then:
- no PR from the prototype branch;
- #2154 is labelled `owner-decision`, and #1763 (the marker) waits for it.

## Consequences (if accepted with the recommendations)
- One migration (client-supplied ids accepted on insert for tables with a `TABLE_SPECS` entry) and an RLS/pgTAP test
  that a client cannot insert with someone else's id.
- The prototype changes: client ids, `23505` handling as in 2, a sign-out prompt, phone-only wiring.
- The consent texts and privacy policy may need a sentence that unsent entries are kept on the device. That is a
  legal document, so it is an owner decision.

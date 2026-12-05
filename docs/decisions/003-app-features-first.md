# 003 — App features first, content freeze

- **Date:** 2026-12-05
- **Status:** accepted (the owner)
- **Details and lanes:** issue #1130

## Context
In the first week of agent work the team shipped about 80 calculators and tools, about 75 guides and hundreds of
SEO pages (pace, cities, races, tracks, glossary). The content side is saturated, its value is uneven, and the panel
and mobile app — the part people would use every day — got far less attention.

## Decision
1. **Freeze new content:** no new calculators, tools, guides, content pages, glossary terms or SEO work. Only fixes
   to existing content (bugs, wrong numbers, accessibility).
2. **Build the app, in this order:** nutrition calendar (photo logging, plate weight, honest estimates) →
   analyses and recommendations computed by `packages/core` → integrations (Apple Health, Health Connect, Garmin,
   calendar feed, watch) → panel and mobile UX.
3. The owner is the first real test user of the panel and the mobile app.

## Consequences
- Paused issues and PRs carry the `on-hold` label; Quality does not merge them.
- Lanes in `agents/ZASADY.md` change (Developer B moves from SEO to integrations; the UI/UX team works on the panel
  and the mobile app first).
- All existing gates stay: migrations, health data, AI (fail-closed), new dependencies and subprocessors remain
  owner decisions.

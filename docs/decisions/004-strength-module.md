# 004 — Strength training module first

- **Date:** 2026-12-09
- **Status:** accepted (the owner)
- **Plan:** [`docs/plans/strength-training.md`](../plans/strength-training.md)

## Context
Athletes who work with a strength coach often get the program as a shared spreadsheet: several weeks side by side,
sessions A and B, and per exercise reps, sets, RIR, tempo, rest, load and a coach comment. The athlete reports how it
went in cell comments next to the load. Finding the file on a drive and writing comments into cells is slow, and the
coach cannot see at a glance what was done.

## Decision
1. **Priority P0:** a strength module where a coach writes the program the way they write it in the spreadsheet,
   the athlete marks each set as done (or corrects load, reps and RIR) and adds a note, and the coach sees plan versus
   execution. Comfortable on the phone and on the computer. P1–P4 from decision 003 follow after P0.
2. **Modules:** a person chooses what they use (running, nutrition, strength, coaching) at sign-up and can change it in
   settings at any time. Switching a module off hides it; it never deletes data.
3. **The agent team runs trimmed:** nine routines, every three hours during the day, five of them on this module
   (lead, core, coach panel, athlete view, UX and tests). No Slack kill switch; the `stop` label on board #9 still
   stops every run.
4. **Later, not now:** video form checks with on-device pose estimation (see the plan).

## Consequences
- New tables, the `modules` column on profiles and new coach permissions are one migration — an owner decision, as
  always. Work that does not need it (core logic, local mode, screens) starts at once.
- Reopening coach invites (closed since the security hardening of 3.11.2026) is an owner decision with a legal check.
- Content freeze from decision 003 stays.

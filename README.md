# Wydolni

[![CI](https://github.com/mrapp-pl/wydolni/actions/workflows/ci.yml/badge.svg)](https://github.com/mrapp-pl/wydolni/actions/workflows/ci.yml)
![Wydolni is free](https://img.shields.io/badge/price-0%20PLN-brightgreen)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue)](LICENSE)

**A free running app for Polish runners — built together with its users.**
Website: **<https://www.wydolni.pl>**

> **Po polsku:** Wydolni to darmowa polska aplikacja dla biegaczy: kalkulatory tempa i wyników, marszobieg,
> katalog jednostek treningowych, dziennik i plany startów. Bez reklam, bez płatnych planów, bez sprzedaży danych.
> Aplikacja jest po polsku — korzystaj z niej na **<https://www.wydolni.pl>**. Zgłoszenia pomysłów i błędów
> przyjmujemy po polsku lub angielsku.

<p>
  <img src="docs/img/kalkulator-tempa-telefon.png" alt="Pace calculator on a phone, light theme" width="240">
  <img src="docs/img/marszobieg-telefon-ciemny.png" alt="The “Run/walk for today” tool on a phone, dark theme" width="240">
</p>
<p>
  <img src="docs/img/kalkulator-tempa-komputer.png" alt="Pace calculator on a desktop" width="500">
</p>

## What Wydolni is

Wydolni is a free, Polish-language running platform (web + mobile): pace and race calculators, run/walk tools,
a training-unit catalogue, a journal and race plans. The app itself is in Polish.

- **Free forever.** No ads, no paid plans, no selling of data.
- **Built with its users.** Their reports, votes and feedback come before our own ideas.
- **Calm and plain-spoken.** A quiet journal and training plan instead of tables nobody understands.
- **Code does the maths, not AI.** Paces, zones, times and plans are computed by ordinary, tested functions
  (`packages/core`). The AI assistant module is currently on hold.
- **Privacy.** Data is stored in the EU (Supabase), health data is never public, and the calculators run in
  your browser without an account.

The app is maintained by mrAPP s.c.

## For runners

### What already works (no account needed)

| What | Where |
|---|---|
| Calculators: pace, race prediction, marathon, taper, gels, heart-rate zones and more | [`/kalkulatory`](https://www.wydolni.pl/kalkulatory) |
| “Run/walk for today” (timer with sound), printable race card, split times, group training | `/narzedzia/…` |
| Pace tables and a race-result conversion table | `/tabela-tempa`, `/tabela-przeliczen-wynikow` |
| Training-unit catalogue and a runner’s glossary | `/katalog`, `/slownik` |
| 4-week challenge | `/kalkulatory/wyzwanie-4-tygodnie` |

Accounts, the journal and cross-device sync are technically ready, but **registration is still closed** (opening it
is the owner’s decision). Until then the app works in local mode — your data stays on your device.

### How to report an idea or a bug

1. Open an issue in the [Issues](https://github.com/mrapp-pl/wydolni/issues/new/choose) tab
   (the “idea” or “bug” form).
2. Describe the **effect for the runner**: what you wanted to do, what happened, what you expected.
3. Do not paste passwords, tokens, e-mail addresses or health data.

Details: [`CONTRIBUTING.md`](CONTRIBUTING.md). Polish or English are both fine. Want to add content yourself (a glossary term, a race, a pace table)? See [Contribute content by pull request](CONTRIBUTING.md#contribute-content-by-pull-request).

### How to help

- Report bugs and unclear spots — ideally with your device and browser.
- Tell us what your training is missing. We judge ideas by how many people would use them.
- Tell your running club or group about Wydolni.
- Send a small pull request — a glossary term, a race or a text fix takes about 30 minutes: see [Your first contribution](CONTRIBUTING.md#your-first-contribution-30-minutes) and the [label legend](CONTRIBUTING.md#labels).

> Content in the app is general training information and does not replace the advice of a doctor or coach.

## For developers

### Tech stack

- **Monorepo:** pnpm + Turborepo, TypeScript (strict).
- **Web:** Next.js 16 (App Router), React 19, Tailwind. **Mobile:** Expo (Expo Router).
- **Data:** Supabase (Postgres with RLS, EU region); without keys the app runs in local mode.
- **Domain logic:** `packages/core` — pure functions tested with Vitest; web, mobile and agents only call them.
- Rules for agents and the directory map: [`CLAUDE.md`](CLAUDE.md), [`ARCHITECTURE.md`](ARCHITECTURE.md).

### Running locally (no secrets needed)

Requirements: Node ≥ 22 and pnpm 10.

```bash
pnpm install
pnpm dev:web      # http://localhost:3000
pnpm dev:mobile   # Expo
```

Without environment variables the app runs in local mode (data on the device, no sign-in). The template for the
variables is [`.env.example`](.env.example); real values (including the `service_role` key) **never** go into the
repository. Risky gates (registration, payments, the AI provider) are off by default.

### Checking changes before a PR

```bash
pnpm typecheck && pnpm lint && pnpm test
pnpm --filter @wydolni/web build
```

One change = one small PR that links an issue (“Closes #N”); commits follow Conventional Commits.

## Documentation

Some documents are still in Polish; they are being translated gradually.

- Repository map: [`ARCHITECTURE.md`](ARCHITECTURE.md)
- Architecture decisions: [`docs/decisions/`](docs/decisions/)
- The team of Claude agents working on the code: [`CLAUDE.md`](CLAUDE.md), [`agents/ZASADY.md`](agents/ZASADY.md)
- What changed for users: [`docs/zmiany/`](docs/zmiany/)

## License

Wydolni is free software under the [GNU Affero General Public License v3.0 or later](LICENSE), with two additional
permissions (device SDKs such as the Garmin FIT SDK, and app stores) described in [`NOTICE.md`](NOTICE.md).
If you run a modified version as a service, you must share its source code with its users.
The name **Wydolni** and the logo are not covered by the licence — a fork needs its own name and logo.

# How to contribute to Wydolni

Wydolni is free and will stay free, and it grows together with its users: your reports, votes and feedback come
before our own ideas. This file describes how it works **today**. The app itself is in Polish; you can write
issues in Polish or English.

> By contributing you agree that your contribution is licensed under the [AGPL-3.0-or-later](LICENSE) with the
> additional permissions in [`NOTICE.md`](NOTICE.md) — the same terms as the rest of the project.

## Report a bug or an idea
1. Check whether someone has already reported the same thing (the “Issues” tab).
2. Describe the **effect for the runner**: what you wanted to do, what happened, what you expected.
   For a bug add the page or screen, device and browser.
3. Do not paste passwords, tokens, e-mail addresses or health data — yours or anyone else’s.
4. A new issue gets the label `pomysl` (idea) or `blad` (bug). After triage it becomes `gotowe-do-pracy`
   (ready to work on) or, when it touches data, law or money, `decyzja-rafal` (the owner decides).

## Run the project
Requirements: Node ≥ 22 and pnpm 10. No secrets are needed — without environment variables the app runs in local mode.

```bash
pnpm install
pnpm dev:web      # http://localhost:3000
pnpm dev:mobile   # Expo
```

Directory map: [`ARCHITECTURE.md`](ARCHITECTURE.md).

## Rules for changes
- **One change = one small PR** (usually up to ~300 lines) that links an issue (“Closes #N”).
- Branch from the current `main`; commits follow Conventional Commits, in English. PR descriptions are in English.
- Everything users of www.wydolni.pl see (UI strings, articles, SEO pages, emails, in-app legal pages) stays in Polish;
  code, identifiers, documentation and everything on GitHub are in English.
- TypeScript strict, no `any`; external data is validated with Zod.
- Domain logic (paces, zones, predictions) lives only in `packages/core`, always with Vitest tests.
  Apps call it and never compute anything on their own.
- A visual change comes with screenshots in light mode, dark mode and on a phone.

## Before you open a PR
```bash
pnpm typecheck && pnpm lint && pnpm test
pnpm --filter @wydolni/web build
```

## Review and merging
Low-risk changes (fixes, tests, accessibility, SEO, documentation, features that collect no new personal data)
are merged after green checks and review. These always go to the **owner**: health data and consents,
database migrations, legal documents, new providers, payments, opening registration and anything published on
behalf of Wydolni. The author of a PR does not merge it.

Pull requests from people outside the maintainer team (including all PRs from forks) are reviewed and merged
**by a human maintainer**. Our automated agents may comment on them, but never run their code or merge them.

## Data and security
- Secrets only in environment variables; the repository contains only `.env.example`.
- Health data is never public. Strava data never goes to AI or to other users.
- Found a vulnerability? Do not describe it in a public issue — use GitHub’s private vulnerability reporting
  (“Security” tab → “Report a vulnerability”).

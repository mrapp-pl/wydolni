# Security policy

> **Po polsku:** lukę bezpieczeństwa zgłoś prywatnie — w zakładce **Security → Report a vulnerability** albo na
> kontakt@mrapp.pl. Nie opisuj jej w publicznym zgłoszeniu i nie dołączaj danych innych osób.

Wydolni processes health data of runners (GDPR art. 9), so we take every report seriously. Thank you for helping
keep runners safe.

## How to report

- **Preferred:** GitHub private vulnerability reporting — the **Security** tab of this repository →
  **Report a vulnerability**.
- **Alternative:** e-mail kontakt@mrapp.pl with the subject "Security".

Please **do not** open a public issue, pull request or discussion about a vulnerability.

Include: what is affected (page, API route, table or file), steps to reproduce, the impact you expect and, if you
have one, a suggested fix. Do not include personal or health data of real people — describe it instead.

## What happens next

| Step | Our target |
|---|---|
| We confirm we received your report | within 72 hours |
| First assessment (valid or not, severity) | within 7 days |
| Fix for a critical or high-severity issue | as soon as possible, usually within 14 days |
| Public disclosure | after the fix, coordinated with you; at the latest 90 days after the report unless we agree otherwise |

We credit reporters in the published security advisory if they wish. Wydolni is a free project and does not run a
paid bug bounty.

## Scope

In scope:

- the website and web app at https://www.wydolni.pl and its API routes,
- the mobile app built from this repository,
- the database access rules (Supabase row level security policies in `supabase/migrations/`),
- the code in this repository, including GitHub Actions workflows.

Out of scope:

- denial-of-service and load testing, spam, social engineering, physical attacks,
- vulnerabilities in third-party services themselves (Supabase, Vercel, GitHub, Strava, Garmin) — report them to
  the vendor,
- reports from automated scanners without a demonstrated impact,
- missing best-practice settings without a concrete security impact.

## Good-faith research

We will not take legal action against research done in good faith that follows these rules:

- use only accounts and data you own; never access, change or delete other people's data,
- stop and report as soon as you see data that is not yours, and do not keep copies of it,
- do not degrade the service for other users,
- give us reasonable time to fix the issue before you disclose it.

## Supported versions

Only the current production version (www.wydolni.pl, built from `main`) and the latest mobile app release receive
security fixes.

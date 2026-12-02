## What changes for the user
<!-- One or two sentences: the effect for the runner first, then the technique. -->

## Why
<!-- Issue: Closes #N -->

## How it was checked
<!-- Tests, manual steps. -->

## Screenshots (UI changes)
<!-- Light / dark / phone. Remove the section if not applicable. -->

## Checklist
- [ ] `pnpm typecheck && pnpm lint && pnpm test`
- [ ] `pnpm --filter @wydolni/web build`
- [ ] Domain logic in `packages/core` with tests
- [ ] No secrets, e-mail addresses or personal data
- [ ] Does not touch migrations, health data, legal documents or payments (if it does — an issue labelled `decyzja-wlasciciela`)

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Accessibility test (axe-core)
`src/test/a11y.test.tsx` renders components to HTML and checks them with `axe-core` in jsdom (`src/test/axe.ts`):
0 violations of class serious/critical. To add a component, add an entry to the `CASES` list (name + an element with
sample props; the component must be renderable with `renderToStaticMarkup`, without browser-only hooks).
Colour contrast is disabled (jsdom does not compute CSS) — the tokens in `@wydolni/ui-tokens` guard it.

## Smoke e2e (Playwright)
Tests the public pages listed in `/sitemap.xml` (status 200, `<title>`, `<h1>`, no `console.error`, no horizontal scrolling at 360 px; no login, no secrets).
Run: `pnpm --filter @wydolni/web build`, then `pnpm --filter @wydolni/web e2e` (the `next start` server starts by itself on port 3100).
First time: `pnpm --filter @wydolni/web exec playwright install chromium`; in an environment with a preinstalled browser: `CHROMIUM_PATH=/path/to/chrome`.
The `e2e/` directory is outside Vitest (`src/**`). The CI step is not added yet — only after measuring the run time (limit < 2 min).

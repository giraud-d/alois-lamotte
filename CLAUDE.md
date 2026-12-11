# Agent notes

## Regression loop

`pnpm test:e2e` is the gate: a change is done when it is green. It rebuilds the site and serves the production preview itself (~30 s), so run it after every edit, not just at the end.

- **Functional red**: fix the code. Read `test-results/<test>/error-context.md` first: it holds the page's ARIA snapshot at the moment of failure.
- **Screenshot red** (`e2e/visual.spec.ts`): an unintended diff is a regression; fix the code. When the visual change is the one asked for, run `pnpm test:e2e:update`, then open each changed PNG under `e2e/visual.spec.ts-snapshots/` and confirm it shows only the intended change before keeping it.

## Writing tests

Import `test` and `expect` from `e2e/fixtures.ts`, never from `@playwright/test`: the fixture stubs every artwork image, fails the test on any console error, and makes `goto` wait for hydration.

Read artwork lists from the rendered gallery (see `artworkLinks` in `e2e/artwork.spec.ts`) so data edits in `src/lib/data/` never break a test. Select elements by role and accessible name.

## Gotchas

- Artwork images are gitignored (`static/assets/paintings`, …) and served from R2 in production: tests and screenshots see a grey placeholder by design.
- `/project` and `/about` are linked but have no route. They are listed in `e2e/known-issues.ts`; remove an entry once its page exists.
- Screenshot baselines are Linux renders (`*-linux.png`) from the developer machine. The Cloudflare build (`pnpm build:ci`) runs every functional test but skips screenshots, so they guard only local runs.

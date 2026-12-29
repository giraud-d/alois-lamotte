# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Portfolio site for the artist Aloïs Lamotte: SvelteKit 2 + Svelte 5 + Tailwind 3, built with `@sveltejs/adapter-cloudflare` and hosted on Cloudflare Pages (see Deployment). No backend: all content lives in the repo, and the UI is in French.

## Commands

Use pnpm (Node version in `.nvmrc`).

```bash
pnpm dev                                  # dev server
pnpm check                                # svelte-kit sync + svelte-check (types)
pnpm lint                                 # prettier --check + eslint
pnpm format                               # prettier --write
pnpm test:e2e                             # full Playwright suite, desktop + mobile projects
pnpm test:e2e e2e/gallery.spec.ts         # one file
pnpm test:e2e --project=desktop -g "contact"   # one project, tests matching a title
```

The Husky pre-commit hook runs `prettier --check .`, `eslint .` and `pnpm check`: run `pnpm format` before committing. Prettier uses tabs, single quotes, no trailing commas, `printWidth` 160, and sorts Tailwind classes.

## Architecture

- **Content is data.** Paintings and illustrations are typed `ArtWork[]` arrays in `src/lib/data/paintings.ts` and `illustrations.ts` (model in `src/lib/models/ArtWork.ts`). An entry's `link` is its URL slug (`/painting/<link>`); array order sets both the gallery order and the previous/next links on detail pages. `paintingsByYear` / `illustrationsByYear` feed the year-grouped galleries.
- **Image URLs are built from `PUBLIC_STATIC_ASSET_BASE_URL`** (`$env/static/public`, so fixed at build time): `/assets` locally (committed `.env`, also forced by `playwright.config.ts`), `https://r2.alois-lamotte.com` on Cloudflare. Originals (`<slug>_main.jpg`, `<slug>_detail-N.jpg`) are committed in `images/`; `pnpm images` (`scripts/images.mjs`) writes the gitignored `static/assets/{paintings,illustrations,projects}/` (full size, `_preview.jpg` for Open Graph, `webp/<name>-<width>.webp`), uploads them to R2 and records dimensions in the committed `src/lib/data/image-sizes.json`. Data files keep the full-size URL; every `<img>` goes through `responsiveImage()` (`src/lib/responsiveImage.ts`) plus a `sizes` attribute, and only `ArtWorkViewer.svelte` loads the full-size file. `e2e/images.spec.ts` fails when `sizes` no longer matches the layout.
- **Routes.** `/` is the fullscreen intro plus `(pages)/home/Home.svelte`. The `(pages)` group layout adds `Header`/`Footer` everywhere except on artwork detail pages, which render `ArtWork.svelte` full-page. `/painting/[link]` is prerendered via `entries()` in `+page.server.ts`; `/illustration/[link]` has no such file and is rendered on demand by the Pages Function.
- **i18n.** `$t('nav.home')` from `src/lib/data/translations.ts` reads `{ fr, en }` pairs; the `language` store in `src/lib/language.ts` is pinned to `'fr'`. Artwork texts and most page copy are hard-coded French.
- **`static/sitemap.xml` is maintained by hand**, and `e2e/navigation.spec.ts` requires every URL in it to answer 200: add new pages there.

## Deployment

Hosted on Cloudflare Pages. Work follows a single flow: one branch per change, then merge it into `main` and push; a pull request is optional.

- Every pushed branch gets a Pages **preview** deployment; `main` is **production** (`alois-lamotte.com`, also `alois-lamotte.pages.dev`). Push the branch, check its preview, then merge.
- Build result and preview URL come back as the `Cloudflare Pages` check run on the pushed commit; its summary holds the URL (`https://<hash>.alois-lamotte.pages.dev`):

  ```bash
  gh api repos/{owner}/{repo}/commits/$(git rev-parse HEAD)/check-runs \
    --jq '.check_runs[] | select(.name=="Cloudflare Pages") | {status, conclusion, summary: .output.summary}'
  ```

- Build settings live in the Cloudflare dashboard, not in the repo (no `wrangler.toml`): command `PUBLIC_STATIC_ASSET_BASE_URL="https://r2.alois-lamotte.com" npm run build:ci`, output `.svelte-kit/cloudflare`. Editing `build:ci` changes what Cloudflare runs.
- `build:ci` first checks that every image is on R2 (`scripts/images.mjs check`), then builds twice: Playwright builds and tests a `/assets` bundle, then `vite build` produces the deployed bundle with the R2 URL. A red test fails the deployment, but no test ever sees the deployed bundle or R2.
- Images are not deployed by git. Run `pnpm images` before pushing new or replaced images: a missing file fails the build. Pages rejects any file over 25 MiB.
- Images on R2 get a 30-day `Cache-Control` at upload, under stable file names: a replaced photo reaches returning visitors late.
- Every build warns that `_routes.json` exceeds Cloudflare's limits and drops 100 exclude rules, so some static requests run the Pages Function. Known; the build still succeeds.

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
- A page that is linked or in the sitemap but has no route yet goes in `e2e/known-issues.ts` (currently empty); remove the entry once the page exists.
- Screenshot baselines are Linux renders (`*-linux.png`) from the developer machine. The Cloudflare build (`pnpm build:ci`) runs every functional test but skips screenshots, so they guard only local runs.

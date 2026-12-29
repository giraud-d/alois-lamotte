# Aloïs Lamotte Website

---

## Documentation

This project is built with **Svelte**, powered by [`sv`](https://github.com/sveltejs/cli).

---

## Git Hooks

Husky hook runs on commit to check **Prettier**, **ESLint**, and **SvelteKit** formatting.

---

## Local Development

### Install dependencies

```bash
pnpm install
```

### Start development server

```bash
pnpm run dev
# or start with browser auto-open
pnpm run dev -- --open
```

### End-to-end tests (Playwright)

```bash
pnpm exec playwright install chromium   # once
pnpm test:e2e                           # build + preview + run every test (desktop & mobile)
pnpm test:e2e:ui                        # interactive mode
pnpm test:e2e:update                    # accept intended visual changes (screenshot baselines)
```

The HTML report is written to `playwright-report/` (`pnpm exec playwright show-report`).
Screenshot tests are skipped with `--headed`: a visible window renders differently from the headless baselines.

### Add or update images

Originals live in `images/paintings`, `images/illustrations` and `images/projects` (JPEG, named `<slug>_main.jpg`, `<slug>_detail-N.jpg`). After adding or replacing one:

```bash
pnpm wrangler login   # once per machine
pnpm images           # generate the missing sizes, then upload them to Cloudflare R2
```

Then commit the original together with `src/lib/data/image-sizes.json`, which the script updates.

- Requires `jpegoptim` (`sudo apt install jpegoptim`).
- `pnpm images generate` only generates (enough to work locally), `pnpm images upload --dry-run` lists what would be sent.
- Files are cached for 30 days: a photo replaced under the same name can take that long to reach returning visitors.

---

## Production Deployment

Every push on `main` is deployed automatically to Cloudflare Pages:
[Production environment](https://alois-lamotte.pages.dev/)

### Images on Cloudflare R2

Images are not deployed by git: run `pnpm images` before pushing. `build:ci` first runs `pnpm images check`, so a missing image fails the build instead of breaking production.

### Configuration on Cloudflare Worker

`build:ci` runs the Playwright tests before `vite build`: a failing test fails the build, so nothing is deployed.
Screenshot tests are skipped there (local only).

```
Configuration de build
Commande de build:PUBLIC_STATIC_ASSET_BASE_URL="https://r2.alois-lamotte.com" npm run build:ci
Sortie du build:.svelte-kit/cloudflare
Répertoire racine:
Commentaires du build:Activé
```

# TODOs

## Should have

- ...

## Nice to have

- ...

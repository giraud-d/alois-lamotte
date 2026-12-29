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

### Generate optimized images

> You can use `install.sh` to install tools

Run the image optimization script if you add or update image assets:

```bash
sh ./static/assets/optimize-jpg-for-web.sh
```

---

## Production Deployment

Every push on `main` is deployed automatically to Cloudflare Pages:
[Production environment](https://alois-lamotte.pages.dev/)

### Upload assets to Cloudflare R2

Before deploying, make sure to upload all image assets, otherwise the pages show broken images:

- Drag and drop the full contents of the `painting` and `illustration` directories, including their `web` and `thumb` subfolders, into the **R2 bucket** on Cloudflare for assets.

This ensures all static images are correctly served in production.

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

## Must have

- Apply TTL on assets

## Should have

- ...

## Nice to have

- Use better image optimization with [Svelte tools](https://svelte.dev/docs/kit/images)

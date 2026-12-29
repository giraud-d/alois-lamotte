import { test, expect, freezeAnimations } from './fixtures';

/**
 * Screenshot baselines: catch layout and styling regressions the functional specs cannot see.
 * After an intended visual change, refresh with `pnpm test:e2e:update` and review the PNG diff.
 */
const PAGES = [
	{ name: 'landing', path: '/' },
	{ name: 'painting-gallery', path: '/painting' },
	{ name: 'illustration-gallery', path: '/illustration' },
	{ name: 'painting-detail', path: '/painting/celeste-II' },
	{ name: 'contact', path: '/contact' }
];

// A visible window renders differently (classic scrollbar steals 15 px, GPU text antialiasing): baselines are headless only.
test.beforeEach(({ headless }) => test.skip(!headless, 'screenshot baselines are taken headless; skipped under --headed'));
// Baselines are rendered with the developer machine's fonts; the Cloudflare build machine has others.
test.skip(!!process.env.CI, 'screenshot baselines are local only; skipped in CI (Cloudflare build)');

for (const { name, path } of PAGES) {
	test(`visual: ${name}`, async ({ page }) => {
		await page.goto(path);
		await page.evaluate(() => document.fonts.ready);
		// A full-page screenshot does not scroll, so lazy images would stay empty.
		await page.evaluate(() => document.querySelectorAll('img').forEach((img) => (img.loading = 'eager')));
		await page.waitForFunction(() => [...document.images].every((img) => img.complete));
		await freezeAnimations(page);
		await expect(page).toHaveScreenshot(`${name}.png`, { fullPage: true });
	});
}

import { test as base, expect, type Page } from '@playwright/test';

/**
 * Artwork images live in gitignored folders (static/assets/paintings, …) or on R2 in production.
 * Every image is replaced by the same placeholder so tests run on a fresh clone and screenshots stay stable.
 */
const PLACEHOLDER_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><rect width="400" height="300" fill="#9ca3af"/><path d="M0 0L400 300M400 0L0 300" stroke="#6b7280" stroke-width="4"/></svg>`;

// Chromium aborts the cross-document view transition (app.css `@view-transition`) when a test ends mid-navigation.
const BENIGN_ERRORS = [/^Transition was aborted because of invalid state/];

export const test = base.extend<{ consoleErrors: string[] }>({
	page: async ({ page }, use) => {
		// Third-party embeds (/project) log their own console errors and must not decide whether the build passes.
		await page.route(
			(url) => url.hostname !== 'localhost',
			(route) => route.fulfill({ status: 200, body: '' })
		);
		await page.route(/\.(jpe?g|png|webp)(\?.*)?$/i, (route) => route.fulfill({ status: 200, contentType: 'image/svg+xml', body: PLACEHOLDER_SVG }));
		// SvelteKit hydrates after `load`: clicks and key presses sent before that are silently lost.
		// Waiting for network idle lets the client bundle start, so every goto lands on an interactive page.
		const goto = page.goto.bind(page);
		page.goto = (url, options) => goto(url, { waitUntil: 'networkidle', ...options });
		await use(page);
	},

	// Auto fixture: any uncaught exception or console.error fails the test.
	consoleErrors: [
		async ({ page }, use) => {
			const errors: string[] = [];
			page.on('pageerror', (err) => {
				if (!BENIGN_ERRORS.some((re) => re.test(err.message))) errors.push(`pageerror: ${err.message}`);
			});
			page.on('console', (msg) => {
				if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
			});
			await use(errors);
			expect(errors, 'the page logged errors').toEqual([]);
		},
		{ auto: true }
	]
});

export { expect };

/** Freeze SVG SMIL animations (waves, gallery blobs); CSS animations are frozen by toHaveScreenshot. */
export async function freezeAnimations(page: Page) {
	await page.evaluate(() => {
		document.querySelectorAll('svg').forEach((svg) => {
			svg.pauseAnimations();
			svg.setCurrentTime(0);
		});
	});
}

export const isMobile = (page: Page) => (page.viewportSize()?.width ?? 1440) < 640;

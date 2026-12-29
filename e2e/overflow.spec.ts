import { test, expect, isMobile } from './fixtures';

const PATHS = ['/', '/home', '/painting', '/illustration', '/painting/celeste-II', '/about', '/project', '/contact'];

for (const width of [375, 1024]) {
	for (const path of PATHS) {
		test(`no horizontal scroll on ${path} at ${width}px`, async ({ page }) => {
			test.skip(isMobile(page), 'sets its own viewport');
			await page.setViewportSize({ width, height: 800 });
			// Third-party embeds (/project) log their own console errors and must not decide whether the build passes.
			await page.route(
				(url) => url.hostname !== 'localhost',
				(route) => route.fulfill({ status: 200, body: '' })
			);
			const response = await page.goto(path);
			expect(response?.status()).toBe(200);

			const scrollWidth = await page.evaluate(() => {
				// Freeze CSS rotations at 45°, where a rotated box is widest.
				for (const animation of document.getAnimations()) {
					animation.pause();
					animation.currentTime = Number(animation.effect?.getComputedTiming().duration) / 8;
				}
				return document.documentElement.scrollWidth;
			});
			expect(scrollWidth).toBeLessThanOrEqual(width);
		});
	}
}

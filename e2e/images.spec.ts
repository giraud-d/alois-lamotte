import { test, expect, isMobile } from './fixtures';

const PATHS = [
	'/',
	'/home',
	'/painting',
	'/illustration',
	'/painting/celeste-II',
	'/painting/un-reflet-I',
	'/illustration/birth-or-death',
	'/about',
	'/project'
];

for (const path of PATHS) {
	for (const width of [1024, 1440, 1920]) {
		test(`images match their displayed size on ${path} at ${width}px`, async ({ page }) => {
			// On mobile the device viewport is used, once.
			test.skip(isMobile(page) && width !== 1440, 'mobile has a single viewport');
			if (!isMobile(page)) await page.setViewportSize({ width, height: Math.round(width / 1.6) });
			await page.goto(path);
			await page.evaluate(() => document.querySelectorAll('img').forEach((img) => (img.loading = 'eager')));
			await page.waitForFunction(() => [...document.images].every((img) => img.complete && img.currentSrc));

			const images = await page.locator('img').evaluateAll((els) =>
				(els as HTMLImageElement[]).map((img) => {
					const box = { width: img.clientWidth, height: img.clientHeight };
					const byHeight = (box.height * Number(img.getAttribute('width'))) / Number(img.getAttribute('height'));
					const fit = getComputedStyle(img).objectFit;
					const shown = fit === 'cover' ? Math.max(box.width, byHeight) : fit === 'contain' ? Math.min(box.width, byHeight) : box.width;
					return {
						name: img.currentSrc.split('/').pop()!,
						needed: shown * devicePixelRatio,
						loaded: Number(img.currentSrc.match(/-(\d+)\.webp$/)?.[1]),
						widths: [...img.srcset.matchAll(/ (\d+)w/g)].map((match) => Number(match[1]))
					};
				})
			);
			expect(images.length).toBeGreaterThan(0);

			for (const { name, needed, loaded, widths } of images) {
				// No srcset: the image is missing from image-sizes.json, run `pnpm images`.
				expect(widths.length, `${name} has a srcset`).toBeGreaterThan(0);
				const ideal = widths.find((candidate) => candidate >= needed) ?? widths.at(-1)!;
				expect(loaded, `${name}: ${Math.round(needed)} px needed, no larger than necessary`).toBeLessThanOrEqual(ideal);
				if (loaded < ideal) expect(loaded / needed, `${name}: ${Math.round(needed)} px needed, sharp enough`).toBeGreaterThan(0.7);
			}
		});
	}
}

test('images below the fold are lazy, the first ones are not', async ({ page }) => {
	await page.goto('/');
	await expect(page.locator('img').first()).not.toHaveAttribute('loading', 'lazy');
	await expect(page.getByRole('figure').locator('img:not([loading="lazy"])')).toHaveCount(0);

	await page.goto('/painting');
	const loading = await page.locator('main img').evaluateAll((els) => els.map((el) => el.getAttribute('loading')));
	expect(loading[0]).toBe('eager');
	expect(new Set(loading.slice(3))).toEqual(new Set(['lazy']));
});

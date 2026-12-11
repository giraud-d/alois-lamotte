import { test, expect, isMobile } from './fixtures';

const GALLERIES = [
	{ path: '/painting', title: 'Peintures' },
	{ path: '/illustration', title: 'Illustrations' }
];

for (const { path, title } of GALLERIES) {
	test.describe(`${title} gallery`, () => {
		test('lists artworks grouped by year, newest first', async ({ page }) => {
			await page.goto(path);
			await expect(page).toHaveTitle(`${title} - Aloïs Lamotte`);
			await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();

			const years = (await page.getByRole('heading', { level: 2 }).allInnerTexts()).map(Number);
			expect(years.length).toBeGreaterThan(0);
			expect(years).toEqual([...years].sort((a, b) => b - a));

			await expect(page.getByRole('button', { name: /^Voir les détails de l'œuvre / }).first()).toBeVisible();
		});

		test('every artwork opens its own detail page', async ({ page }) => {
			test.skip(isMobile(page), 'viewport-independent, covered on desktop');
			await page.goto(path);
			const cards = page.getByRole('button', { name: /^Voir les détails de l'œuvre / });
			const artworks = await cards.evaluateAll((els) =>
				els.map((el) => ({ href: el.getAttribute('href')!, title: el.querySelector('img')!.getAttribute('alt')! }))
			);
			expect(artworks.length).toBeGreaterThan(0);

			for (const { href, title: artTitle } of artworks) {
				await page.goto(href);
				await expect(page.getByRole('heading', { level: 1, name: artTitle, exact: true }), href).toBeVisible();
				await expect(page, href).toHaveTitle(`${artTitle} - Aloïs Lamotte`);
			}
		});
	});
}

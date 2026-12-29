import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';

/** Detail-page links in gallery order, read from the gallery itself so data edits never break the test. */
async function artworkLinks(page: Page, type: 'painting' | 'illustration') {
	await page.goto(`/${type}`);
	return page.getByRole('button', { name: /^Voir les détails de l'œuvre / }).evaluateAll((els) => els.map((el) => el.getAttribute('href')!));
}

// Thumbnails have alt="" so the only accessible img in the figure is the main view.
const mainImage = (page: Page) => page.getByRole('figure').getByRole('img');

test('detail page shows metadata and links back to the gallery', async ({ page }) => {
	const [first] = await artworkLinks(page, 'painting');
	await page.goto(first);

	const figure = page.getByRole('figure');
	await expect(figure.getByRole('heading', { level: 1 })).toBeVisible();
	await expect(figure.locator('time')).toHaveText(/^\d{4}$/);

	await page.getByRole('link', { name: '← Retour à la galerie' }).click();
	await expect(page).toHaveURL('/painting');
});

test('previous / next links walk through the artworks', async ({ page }) => {
	const links = await artworkLinks(page, 'painting');
	expect(links.length).toBeGreaterThan(2);

	await page.goto(links[0]);
	await expect(page.getByRole('link', { name: 'Précédent' })).toHaveCount(0);
	await page.getByRole('link', { name: 'Suivant' }).click();
	await expect(page).toHaveURL(links[1]);
	await page.getByRole('link', { name: 'Précédent' }).click();
	await expect(page).toHaveURL(links[0]);

	await page.goto(links.at(-1)!);
	await expect(page.getByRole('link', { name: 'Suivant' })).toHaveCount(0);
});

test('thumbnails and arrow keys switch the displayed view', async ({ page }) => {
	await page.goto('/painting/celeste-II');
	const thumbs = page.getByRole('button', { name: /^Vue \d+$/ });
	const count = await thumbs.count();
	expect(count).toBeGreaterThan(1);

	const firstSrc = await mainImage(page).getAttribute('src');
	await page.getByRole('button', { name: 'Vue 2' }).click();
	await expect(mainImage(page)).not.toHaveAttribute('src', firstSrc!);

	await page.keyboard.press('ArrowLeft');
	await expect(mainImage(page)).toHaveAttribute('src', firstSrc!);
});

test('ArrowRight past the last view goes to the next artwork', async ({ page }) => {
	const links = await artworkLinks(page, 'painting');
	await page.goto(links[0]);
	const views = Math.max(1, await page.getByRole('button', { name: /^Vue \d+$/ }).count());

	for (let i = 0; i < views; i++) await page.keyboard.press('ArrowRight');
	await expect(page).toHaveURL(links[1]);
});

test('fullscreen viewer opens on click and closes with Escape or the close button', async ({ page }) => {
	await page.goto('/painting/celeste-II');
	const dialog = page.getByRole('dialog');

	await mainImage(page).click();
	await expect(dialog).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(dialog).toBeHidden();

	await mainImage(page).click();
	await dialog.getByRole('button', { name: 'Fermer' }).click();
	await expect(dialog).toBeHidden();
});

test('fullscreen viewer takes focus, keeps it and gives it back', async ({ page }) => {
	await page.goto('/painting/celeste-II');
	const trigger = page.getByRole('button', { name: /en plein écran$/ });
	const dialog = page.getByRole('dialog');

	await trigger.focus();
	await page.keyboard.press('Enter');
	await expect(dialog.getByRole('button', { name: 'Fermer' })).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(dialog).toBeHidden();
	await expect(trigger).toBeFocused();
});

test('Enter on a thumbnail switches the view without opening the viewer', async ({ page }) => {
	await page.goto('/painting/celeste-II');
	const firstSrc = await mainImage(page).getAttribute('src');
	await page.getByRole('button', { name: 'Vue 2' }).focus();
	await page.keyboard.press('Enter');
	await expect(mainImage(page)).not.toHaveAttribute('src', firstSrc!);
	await expect(page.getByRole('dialog')).toBeHidden();
});

test('arrow keys loop through the views inside the viewer', async ({ page }) => {
	await page.goto('/painting/celeste-II');
	const count = await page.getByRole('button', { name: /^Vue \d+$/ }).count();
	await mainImage(page).click();
	const status = page.getByRole('dialog').getByRole('status');

	await expect(status).toContainText(`Vue 1 sur ${count}`);
	await page.keyboard.press('ArrowRight');
	await expect(status).toContainText(`Vue 2 sur ${count}`);
	for (let i = 1; i < count; i++) await page.keyboard.press('ArrowRight');
	await expect(status).toContainText(`Vue 1 sur ${count}`);
	await expect(page).toHaveURL('/painting/celeste-II');
});

test('originals are requested only when the viewer opens, one view at a time', async ({ page }) => {
	const originals: string[] = [];
	page.on('request', (request) => {
		if (/_(main|detail-\d+)\.jpg$/.test(request.url()) && !/\/(web|thumb)\//.test(request.url())) originals.push(request.url());
	});
	await page.goto('/painting/celeste-II');
	expect(originals).toEqual([]);

	await mainImage(page).click();
	await expect.poll(() => originals.length).toBe(1);
	expect(originals[0]).toContain('_main.jpg');
});

test.describe('zoom', () => {
	test.beforeEach(async ({ page }) => {
		// The shared placeholder is smaller than the screen, so there would be nothing to zoom into.
		const large = '<svg xmlns="http://www.w3.org/2000/svg" width="6000" height="4000"><rect width="6000" height="4000" fill="#9ca3af"/></svg>';
		await page.route(/\.jpg$/, (route) => route.fulfill({ contentType: 'image/svg+xml', body: large }));
		await page.goto('/painting/celeste-II');
		await mainImage(page).click();
		await expect(page.getByRole('button', { name: 'Zoomer', exact: true })).toBeVisible();
	});

	const zoomLevel = async (page: Page) => Number((await page.getByRole('dialog').getByRole('status').textContent())!.match(/zoom (\d+)/)![1]);
	const imageBox = async (page: Page) => (await page.getByRole('dialog').getByRole('img').boundingBox())!;

	test('buttons and keys zoom in and out, within bounds', async ({ page }) => {
		await page.getByRole('button', { name: 'Zoomer', exact: true }).click();
		await expect.poll(() => zoomLevel(page)).toBe(150);
		await page.keyboard.press('-');
		await expect.poll(() => zoomLevel(page)).toBe(100);
		await page.keyboard.press('-');
		await expect.poll(() => zoomLevel(page)).toBe(100);

		for (let i = 0; i < 12; i++) await page.keyboard.press('+');
		// Real pixels: the image is displayed at its natural width, no more.
		await expect.poll(async () => Math.round((await imageBox(page)).width)).toBe(6000);
		await page.keyboard.press('0');
		await expect.poll(() => zoomLevel(page)).toBe(100);
	});

	test('a click zooms, a drag pans and a second click zooms out', async ({ page }) => {
		const stage = (await page.getByTestId('viewer-stage').boundingBox())!;
		const cx = stage.x + stage.width / 2;
		const cy = stage.y + stage.height / 2;

		await page.mouse.click(cx, cy);
		await expect.poll(() => zoomLevel(page)).toBe(300);
		// Wait for the zoom transition to end before measuring positions.
		await page.waitForFunction(() => document.getAnimations().length === 0);
		const before = await imageBox(page);
		await page.mouse.move(cx, cy);
		await page.mouse.down();
		await page.mouse.move(cx - 100, cy, { steps: 5 });
		await page.mouse.up();
		await expect.poll(async () => Math.round((await imageBox(page)).x - before.x)).toBe(-100);
		expect(await zoomLevel(page)).toBe(300);

		await page.mouse.click(cx, cy);
		await expect.poll(() => zoomLevel(page)).toBe(100);
	});

	test('the wheel zooms towards the pointer', async ({ page, isMobile }) => {
		test.skip(isMobile, 'no wheel on touch devices');
		const before = await imageBox(page);
		const point = { x: before.x + before.width / 4, y: before.y + before.height / 2 };
		await page.mouse.move(point.x, point.y);
		await page.mouse.wheel(0, -400);
		await expect.poll(() => zoomLevel(page)).toBeGreaterThan(200);
		const after = await imageBox(page);
		expect((point.x - after.x) / after.width).toBeCloseTo(0.25, 2);
	});
});

test('contact call to action shows only on artworks for sale or available as print', async ({ page }) => {
	for (const link of await artworkLinks(page, 'illustration')) {
		await page.goto(link);
		const figure = page.getByRole('figure');
		await expect(figure.getByRole('heading', { level: 1 })).toBeVisible();
		const available = (await figure.getByText(/^(À vendre|Print disponible)$/).count()) > 0;
		await expect(figure.getByRole('link', { name: 'Contactez-moi' }), link).toHaveCount(available ? 1 : 0);
	}
});

test('featured artwork on the home page has no contact call to action', async ({ page }) => {
	await page.goto('/home');
	await expect(page.getByRole('figure')).toBeVisible();
	await expect(page.getByRole('link', { name: 'Contactez-moi' })).toHaveCount(0);
});

test('contact call to action leads to the contact page, by click or keyboard', async ({ page }) => {
	const cta = page.getByRole('link', { name: 'Contactez-moi' });

	await page.goto('/painting/celeste-II');
	await cta.click();
	await expect(page).toHaveURL('/contact');

	await page.goto('/painting/celeste-II');
	await cta.focus();
	await page.keyboard.press('Enter');
	await expect(page).toHaveURL('/contact');
	await expect(page.getByRole('dialog')).toBeHidden();
});

test('unknown artwork shows the not-found message', async ({ page }) => {
	await page.goto('/illustration/does-not-exist');
	await expect(page.getByText('Œuvre non trouvée')).toBeVisible();
});

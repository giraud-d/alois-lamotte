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
	await expect(page.locator('body')).not.toHaveClass(/modal-open/);
});

test('unknown artwork shows the not-found message', async ({ page }) => {
	await page.goto('/illustration/does-not-exist');
	await expect(page.getByText('Œuvre non trouvée')).toBeVisible();
});

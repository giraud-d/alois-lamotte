import { test, expect, isMobile } from './fixtures';
import { MISSING_PAGES } from './known-issues';

const NAV = [
	{ label: 'Accueil', href: '/home', h1: 'Bienvenue !' },
	{ label: 'Peintures', href: '/painting', h1: 'Peintures' },
	{ label: 'Illustrations', href: '/illustration', h1: 'Illustrations' },
	{ label: 'Projets', href: '/project', h1: 'Projets' },
	{ label: 'À propos', href: '/about', h1: 'À propos' },
	{ label: 'Contact', href: '/contact', h1: 'Contact' }
];

test('landing page shows the intro, welcome text and featured artwork', async ({ page }) => {
	await page.goto('/');
	await expect(page).toHaveTitle('Aloïs Lamotte');
	await expect(page.getByRole('img', { name: /perspective pour une école d'architecture/ })).toBeVisible();
	await expect(page.getByRole('heading', { level: 1, name: 'Bienvenue !' })).toBeVisible();
	await expect(page.getByRole('heading', { name: 'À la une' })).toBeVisible();
	await expect(page.getByRole('contentinfo')).toContainText('Alois Lamotte');
});

test('home category tiles lead to the galleries', async ({ page }) => {
	await page.goto('/home');
	await page.getByRole('link', { name: 'Découvrir mes peintures' }).click();
	await expect(page).toHaveURL('/painting');
	await page.goBack();
	await page.getByRole('link', { name: 'Découvrir mes illustrations' }).click();
	await expect(page).toHaveURL('/illustration');
});

for (const { label, href, h1 } of NAV) {
	test(`navbar link "${label}" opens ${href}`, async ({ page }) => {
		test.fixme(MISSING_PAGES.includes(href), `${href} has no route yet (see e2e/known-issues.ts)`);
		await page.goto('/contact' === href ? '/home' : '/contact');

		const nav = page.getByRole('navigation');
		if (isMobile(page)) await nav.getByRole('button', { name: 'Open main menu' }).click();
		await nav.getByRole('link', { name: label, exact: true }).click();

		await expect(page).toHaveURL(href);
		await expect(page.getByRole('heading', { level: 1, name: h1 })).toBeVisible();
		if (isMobile(page)) await nav.getByRole('button', { name: 'Open main menu' }).click();
		await expect(nav.getByRole('link', { name: label, exact: true })).toHaveAttribute('aria-current', 'page');
	});
}

test('mobile menu opens, focuses its first link and closes with Escape', async ({ page }) => {
	test.skip(!isMobile(page), 'mobile only');
	await page.goto('/contact');
	const button = page.getByRole('button', { name: 'Open main menu' });
	await expect(button).toHaveAttribute('aria-expanded', 'false');

	await button.click();
	await expect(button).toHaveAttribute('aria-expanded', 'true');
	await expect(page.locator('#mobile-menu').getByRole('link', { name: 'Accueil' })).toBeFocused();

	await page.keyboard.press('Escape');
	await expect(page.locator('#mobile-menu')).toBeHidden();
});

test('contact page exposes Instagram and e-mail', async ({ page }) => {
	await page.goto('/contact');
	await expect(page).toHaveTitle('Contact - Aloïs Lamotte');
	await expect(page.getByRole('main').getByRole('link', { name: /Instagram/ })).toHaveAttribute('href', 'https://www.instagram.com/mawgwar/');
	await expect(page.getByRole('link', { name: /contact@alois-lamotte\.com/ })).toHaveAttribute('href', 'mailto:contact@alois-lamotte.com');
});

test('every sitemap URL responds 200', async ({ page, request }) => {
	test.skip(isMobile(page), 'viewport-independent');
	const xml = await (await request.get('/sitemap.xml')).text();
	const paths = [...xml.matchAll(/<loc>https:\/\/alois-lamotte\.com([^<]*)<\/loc>/g)].map((m) => m[1] || '/');
	expect(paths.length).toBeGreaterThan(0);

	for (const path of paths.filter((p) => !MISSING_PAGES.includes(p))) {
		const res = await request.get(path);
		expect(res.status(), path).toBe(200);
	}
});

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
	await expect(page.getByRole('contentinfo')).toContainText('Aloïs Lamotte');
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
		if (isMobile(page)) await nav.getByRole('button', { name: 'Ouvrir le menu principal' }).click();
		await nav.getByRole('link', { name: label, exact: true }).click();

		await expect(page).toHaveURL(href);
		await expect(page.getByRole('heading', { level: 1, name: h1 })).toBeVisible();
		if (isMobile(page)) await nav.getByRole('button', { name: 'Ouvrir le menu principal' }).click();
		await expect(nav.getByRole('link', { name: label, exact: true })).toHaveAttribute('aria-current', 'page');
	});
}

test('mobile menu opens, focuses its first link and closes with Escape', async ({ page }) => {
	test.skip(!isMobile(page), 'mobile only');
	await page.goto('/contact');
	const button = page.getByRole('button', { name: 'Ouvrir le menu principal' });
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
	await expect(page.locator('a[href^="mailto:"][target]')).toHaveCount(0);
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

test('sitemap lists every artwork of the galleries', async ({ page, request }) => {
	test.skip(isMobile(page), 'viewport-independent');
	const xml = await (await request.get('/sitemap.xml')).text();

	for (const gallery of ['/painting', '/illustration']) {
		await page.goto(gallery);
		const links = await page.getByRole('button', { name: /^Voir les détails de l'œuvre / }).evaluateAll((els) => els.map((el) => el.getAttribute('href')!));
		expect(links.length).toBeGreaterThan(0);
		expect(
			links.filter((link) => !xml.includes(`<loc>https://alois-lamotte.com${link}</loc>`)),
			'artworks missing from static/sitemap.xml'
		).toEqual([]);
	}
});

test('footer Instagram link and burger button have a 44 px touch target', async ({ page }) => {
	await page.goto('/contact');
	const targets = [page.getByRole('contentinfo').getByRole('link', { name: /Instagram/ })];
	if (isMobile(page)) targets.push(page.getByRole('button', { name: 'Ouvrir le menu principal' }));

	for (const target of targets) {
		await target.scrollIntoViewIfNeeded();
		// Hit-test 21.5 px away from the centre on each side: the target extends beyond the visible box.
		const hits = await target.evaluate((el) => {
			const { x, y, width, height } = el.getBoundingClientRect();
			const [cx, cy, d] = [x + width / 2, y + height / 2, 21.5];
			return [
				[cx - d, cy],
				[cx + d, cy],
				[cx, cy - d],
				[cx, cy + d]
			].map(([px, py]) => el.contains(document.elementFromPoint(px, py)));
		});
		expect(hits).toEqual([true, true, true, true]);
	}
});

test('footer sits at the bottom of the window when the page is short', async ({ page }) => {
	const { width } = page.viewportSize()!;
	await page.setViewportSize({ width, height: 1600 });
	await page.goto('/contact');
	const bottom = await page.getByRole('contentinfo').evaluate((el) => el.getBoundingClientRect().bottom);
	expect(bottom).toBeCloseTo(1600, 0);
	expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(1600);
});

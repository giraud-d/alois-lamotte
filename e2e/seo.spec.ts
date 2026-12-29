import { test, expect, isMobile } from './fixtures';

const PATHS = ['/', '/home', '/painting', '/illustration', '/painting/celeste-II', '/illustration/mes-fantomes', '/about', '/project', '/contact'];

for (const path of PATHS) {
	test(`${path} is in French and has one complete set of sharing tags`, async ({ page, request }) => {
		test.skip(isMobile(page), 'viewport-independent');
		// Crawlers do not run JavaScript: read the served HTML, not the hydrated page.
		const html = await (await request.get(path)).text();
		await page.setContent(html.replace(/<script[\s\S]*?<\/script>/g, ''));

		await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
		await expect(page.locator('title')).toHaveCount(1);
		await expect(page.locator('meta[name="description"]')).toHaveCount(1);

		const og = (name: string) => page.locator(`meta[property="og:${name}"]`);
		await expect(og('title')).toHaveAttribute('content', await page.title());
		await expect(og('description')).toHaveAttribute('content', /.+/);
		await expect(og('type')).toHaveAttribute('content', /^\/(painting|illustration)\/./.test(path) ? 'article' : 'website');
		await expect(og('url')).toHaveAttribute('content', `https://alois-lamotte.com${path}`);
		await expect(og('image')).toHaveAttribute('content', /^https:\/\/.+\.jpg$/);
		await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');
	});
}

test('artwork pages share their own image', async ({ page, request }) => {
	test.skip(isMobile(page), 'viewport-independent');
	expect(await (await request.get('/painting/celeste-II')).text()).toMatch(/og:image" content="[^"]+\/paintings\/celeste-II_preview\.jpg"/);
	expect(await (await request.get('/illustration/mes-fantomes')).text()).toMatch(/og:image" content="[^"]+\/illustrations\/mes-fantomes_preview\.jpg"/);
});

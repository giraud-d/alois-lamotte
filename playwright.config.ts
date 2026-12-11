import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;

export default defineConfig({
	testDir: 'e2e',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? 'list' : [['list'], ['html', { open: 'never' }]],
	use: {
		baseURL: `http://localhost:${PORT}`,
		trace: 'retain-on-failure'
	},
	expect: {
		toHaveScreenshot: { maxDiffPixels: 50, animations: 'disabled', caret: 'hide' }
	},
	projects: [
		{ name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
		{ name: 'mobile', use: { ...devices['Pixel 7'] } }
	],
	// Always rebuild: a reused server would test a stale build after an edit.
	webServer: {
		command: `pnpm build && pnpm preview --port ${PORT} --strictPort`,
		url: `http://localhost:${PORT}`,
		// Test build always serves local asset paths, even when the Cloudflare build sets the R2 URL.
		env: { PUBLIC_STATIC_ASSET_BASE_URL: '/assets' },
		reuseExistingServer: false,
		timeout: 120_000
	}
});

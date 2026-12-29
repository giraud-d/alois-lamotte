import adapter from '@sveltejs/adapter-cloudflare';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	// Consult https://svelte.dev/docs/kit/integrations
	// for more information about preprocessors
	preprocess: vitePreprocess(),

	kit: {
		adapter: adapter(),
		prerender: {
			// Artwork images are gitignored, so a fresh clone (the Cloudflare test build) does not have them.
			// Any other broken link still fails the build.
			handleHttpError: ({ status, path, message }) => {
				if (status === 404 && /^\/assets\/(paintings|illustrations|projects)\//.test(path)) return;
				throw new Error(message);
			}
		}
	}
};

export default config;

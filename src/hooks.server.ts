import type { Handle } from '@sveltejs/kit';

/** Preload the body font (Montserrat 400) on top of SvelteKit's default js and css preloads. */
export const handle: Handle = ({ event, resolve }) =>
	resolve(event, {
		preload: ({ type, path }) => type === 'js' || type === 'css' || (type === 'font' && path.includes('montserrat-latin-400-normal'))
	});

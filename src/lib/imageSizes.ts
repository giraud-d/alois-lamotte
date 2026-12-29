/**
 * Each artwork view exists in three sizes, all written by static/assets/optimize-jpg-for-web.sh:
 * `<folder>/<file>` (original), `<folder>/web/<file>` (1600 px) and `<folder>/thumb/<file>` (200 px).
 */
export type ImageSize = 'web' | 'thumb';

export function sizedView(view: string, size: ImageSize): string {
	return view.replace(/\/([^/]+)$/, `/${size}/$1`);
}

import sizes from '$lib/data/image-sizes.json';

type ImageSize = { width: number; height: number; widths: number[] };

/** Real dimensions and available widths of an original, written by `pnpm images`. */
export function imageSize(url: string): ImageSize | undefined {
	const key = url.match(/([^/]+\/[^/]+)\.jpg$/)?.[1];
	return (sizes as Record<string, ImageSize>)[key ?? ''];
}

export function imageRatio(url: string): number {
	const size = imageSize(url);
	return size ? size.width / size.height : 1;
}

/**
 * `src`, `srcset` and dimensions for an `<img>`, from the URL of its original.
 * Always pass a `sizes` attribute too: without it the browser assumes the image fills the window.
 */
export function responsiveImage(url: string) {
	const size = imageSize(url);
	// Not processed by `pnpm images` yet: show the original rather than a broken image.
	if (!size) return { src: url };
	const variant = (width: number) => url.replace(/([^/]+)\.jpg$/, `webp/$1-${width}.webp`);
	return {
		src: variant(size.widths.findLast((width) => width <= 1200) ?? size.widths[0]),
		srcset: size.widths.map((width) => `${variant(width)} ${width}w`).join(', '),
		width: size.width,
		height: size.height
	};
}

/** `sizes` for an image that covers a square of `side` pixels: a landscape one is wider than the square. */
export function squareSizes(url: string, side: number): string {
	return `${Math.ceil(side * Math.max(1, imageRatio(url)))}px`;
}

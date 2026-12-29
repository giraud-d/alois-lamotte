/**
 * Artwork images: the originals in images/ become the files served from static/assets (dev) and R2 (production).
 *
 *   pnpm images            generate what is missing or outdated, then upload it to R2
 *   pnpm images generate   only generate (--force regenerates everything)
 *   pnpm images upload     only upload (--dry-run lists the files without sending them)
 *   pnpm images check      fail if R2 misses a file the site can request (run by build:ci)
 *
 * For images/paintings/x_main.jpg it writes in static/assets/paintings/:
 *   x_main.jpg              full size, only loaded by the fullscreen viewer
 *   x_preview.jpg           500 px JPEG for social networks (*_main only)
 *   webp/x_main-<width>.webp  the srcset widths, never wider than the original
 * and records sizes and widths in src/lib/data/image-sizes.json, which the site builds its srcset from.
 */
import { execFile } from 'node:child_process';
import { copyFile, mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs, promisify } from 'node:util';

const run = promisify(execFile);

const ROOT = path.resolve(import.meta.dirname, '..');
const ORIGINALS = path.join(ROOT, 'images');
const OUTPUT = path.join(ROOT, 'static/assets');
const MANIFEST = path.join(ROOT, 'src/lib/data/image-sizes.json');
const FOLDERS = ['paintings', 'illustrations', 'projects'];

const WIDTHS = [200, 400, 800, 1200, 2400];
const WEBP_QUALITY = 80;

const BUCKET = 'alois-lamotte-media';
const PUBLIC_URL = 'https://r2.alois-lamotte.com';
// File names never change, so a replaced photo takes up to this long to reach returning visitors.
const CACHE_CONTROL = 'public, max-age=2592000';

/** Run `task` on every item, `limit` at a time. */
async function forEachParallel(items, limit, task) {
	const queue = [...items];
	await Promise.all(
		Array.from({ length: limit }, async () => {
			for (let item = queue.shift(); item !== undefined; item = queue.shift()) await task(item);
		})
	);
}

/** The fixed widths below the original, plus the original width when the widest of them is clearly smaller. */
function variantWidths(width) {
	const widths = WIDTHS.filter((w) => w <= width);
	if (width < WIDTHS.at(-1) && width > (widths.at(-1) ?? 0) * 1.1) widths.push(width);
	return widths;
}

const previewKey = (key) => (key.endsWith('_main') ? [`${key.replace(/_main$/, '_preview')}.jpg`] : []);
const webpKey = (key, width) => `${path.posix.dirname(key)}/webp/${path.posix.basename(key)}-${width}.webp`;
const filesOf = (key, { widths }) => [`${key}.jpg`, ...previewKey(key), ...widths.map((w) => webpKey(key, w))];

const readManifest = async () => JSON.parse(await readFile(MANIFEST, 'utf8'));
const mtime = (file) =>
	stat(file).then(
		(s) => s.mtimeMs,
		() => 0
	);

async function generate({ force }) {
	const { default: sharp } = await import('sharp');
	const manifest = {};
	const sources = [];
	for (const folder of FOLDERS) {
		await mkdir(path.join(OUTPUT, folder, 'webp'), { recursive: true });
		for (const file of await readdir(path.join(ORIGINALS, folder))) {
			if (/\.jpe?g$/i.test(file)) sources.push({ source: path.join(ORIGINALS, folder, file), key: `${folder}/${path.parse(file).name}` });
		}
	}

	let written = 0;
	await forEachParallel(sources, 4, async ({ source, key }) => {
		const { autoOrient, space, orientation = 1 } = await sharp(source).metadata();
		const entry = { width: autoOrient.width, height: autoOrient.height, widths: variantWidths(autoOrient.width) };
		manifest[key] = entry;

		const outputs = filesOf(key, entry).map((file) => path.join(OUTPUT, file));
		const sourceTime = await mtime(source);
		const isFresh = (await Promise.all(outputs.map(mtime))).every((time) => time >= sourceTime && time > 0);
		if (isFresh && !force) return;

		const fullSize = path.join(OUTPUT, `${key}.jpg`);
		if (space === 'cmyk' || orientation > 1) {
			await sharp(source).autoOrient().toColourspace('srgb').jpeg({ quality: 95 }).toFile(fullSize);
		} else {
			// Lossless. The colour profile stays: most photos are in Adobe RGB and look dull without it.
			await copyFile(source, fullSize);
			await run('jpegoptim', ['--quiet', '--strip-exif', '--strip-iptc', '--strip-xmp', '--strip-com', fullSize]);
		}
		// Resized versions are converted to sRGB by sharp, using the embedded profile.
		for (const file of previewKey(key)) {
			await sharp(source)
				.autoOrient()
				.resize(500, 500, { fit: 'inside', withoutEnlargement: true })
				.jpeg({ quality: 80, progressive: true })
				.toFile(path.join(OUTPUT, file));
		}
		for (const width of entry.widths) {
			await sharp(source)
				.autoOrient()
				.resize(width)
				.webp({ quality: WEBP_QUALITY })
				.toFile(path.join(OUTPUT, webpKey(key, width)));
		}
		written++;
		console.log(`generated ${key}`);
	});

	const lines = Object.keys(manifest)
		.sort()
		.map((key) => {
			const { width, height, widths } = manifest[key];
			return `\t"${key}": { "width": ${width}, "height": ${height}, "widths": [${widths.join(', ')}] }`;
		});
	await writeFile(MANIFEST, `{\n${lines.join(',\n')}\n}\n`);
	console.log(`${written} image(s) generated, ${sources.length - written} already up to date.`);
}

async function head(file, base = PUBLIC_URL) {
	for (let attempt = 1; ; attempt++) {
		try {
			const response = await fetch(`${base}/${file}`, { method: 'HEAD', headers: { 'accept-encoding': 'identity' } });
			if (response.ok || response.status === 404) return response;
			throw new Error(`HTTP ${response.status}`);
		} catch (error) {
			if (attempt === 4) throw new Error(`Cannot check ${base}/${file}: ${error.message}`);
			await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
		}
	}
}

const allFiles = async () => Object.entries(await readManifest()).flatMap(([key, entry]) => filesOf(key, entry));

async function upload({ dryRun }) {
	const pending = [];
	await forEachParallel(await allFiles(), 16, async (file) => {
		const { size } = await stat(path.join(OUTPUT, file));
		const remote = await head(file);
		const reason = !remote.ok
			? 'new'
			: Number(remote.headers.get('content-length')) !== size
				? 'changed'
				: remote.headers.get('cache-control') !== CACHE_CONTROL
					? 'cache duration'
					: null;
		if (reason) pending.push({ file, size, reason });
	});
	pending.sort((a, b) => a.file.localeCompare(b.file));

	const total = (pending.reduce((sum, { size }) => sum + size, 0) / 1e6).toFixed(1);
	console.log(`${pending.length} file(s) to upload to ${BUCKET}, ${total} MB.`);
	if (dryRun) {
		for (const { file, reason } of pending) console.log(`  ${reason.padEnd(14)} ${file}`);
		return;
	}
	if (pending.length === 0) return;

	const wrangler = (...args) =>
		run(process.execPath, [path.join(ROOT, 'node_modules/wrangler/bin/wrangler.js'), ...args], { env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' } });
	// One call first, so an expired login is refreshed once and not by several uploads at a time.
	await wrangler('r2', 'bucket', 'list').catch(() => {
		throw new Error('Not logged in to Cloudflare: run `pnpm wrangler login` first.');
	});

	let done = 0;
	const failed = [];
	await forEachParallel(pending, 5, async ({ file }) => {
		const type = file.endsWith('.webp') ? 'image/webp' : 'image/jpeg';
		const args = ['r2', 'object', 'put', `${BUCKET}/${file}`, '--remote', '--file', path.join(OUTPUT, file)];
		const send = () => wrangler(...args, '--content-type', type, '--cache-control', CACHE_CONTROL);
		try {
			await send().catch(send);
			console.log(`[${++done}/${pending.length}] ${file}`);
		} catch (error) {
			failed.push(file);
			console.error(`FAILED ${file}: ${error.stderr || error.message}`);
		}
	});
	if (failed.length > 0) throw new Error(`${failed.length} upload(s) failed: run the command again, it resumes where it stopped.`);
}

async function check() {
	const base = process.env.PUBLIC_STATIC_ASSET_BASE_URL?.startsWith('https://') ? process.env.PUBLIC_STATIC_ASSET_BASE_URL : PUBLIC_URL;
	const files = await allFiles();
	const missing = [];
	await forEachParallel(files, 16, async (file) => {
		if (!(await head(file, base)).ok) missing.push(file);
	});
	if (missing.length > 0) {
		throw new Error(`${missing.length} image(s) missing on ${base}, run \`pnpm images\`:\n${missing.sort().join('\n')}`);
	}
	console.log(`All ${files.length} images are on ${base}.`);
}

const { values: options, positionals } = parseArgs({
	allowPositionals: true,
	options: { force: { type: 'boolean' }, 'dry-run': { type: 'boolean' } }
});
const steps = { generate: [generate], upload: [upload], check: [check], all: [generate, upload] }[positionals[0] ?? 'all'];

try {
	if (!steps) throw new Error(`Unknown command "${positionals[0]}": use generate, upload or check.`);
	for (const step of steps) await step({ force: options.force, dryRun: options['dry-run'] });
} catch (error) {
	console.error(error.message);
	process.exitCode = 1;
}

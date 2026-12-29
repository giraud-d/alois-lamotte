<script lang="ts">
	import { page } from '$app/stores';
	import { PUBLIC_STATIC_ASSET_BASE_URL } from '$env/static/public';

	const SITE_URL = 'https://alois-lamotte.com';

	let {
		title,
		description,
		image = `${PUBLIC_STATIC_ASSET_BASE_URL}/illustrations/perspective-pour-ecole-architecture_preview.jpg`,
		type = 'website'
	}: { title: string; description: string; image?: string; type?: 'website' | 'article' } = $props();

	// Social networks need absolute URLs, and $page.url.origin is a dummy host while prerendering.
	let url: string = $derived(SITE_URL + $page.url.pathname);
	let imageUrl: string = $derived(new URL(image, SITE_URL).href);
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<meta property="og:site_name" content="Aloïs Lamotte" />
	<meta property="og:locale" content="fr_FR" />
	<meta property="og:type" content={type} />
	<meta property="og:url" content={url} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:image" content={imageUrl} />
	<meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<script lang="ts">
	import Home from './(pages)/home/Home.svelte';
	import Header from '$lib/components/Header.svelte';
	import '../app.css';
	import Footer from '$lib/components/Footer.svelte';
	import { imageRatio, responsiveImage } from '$lib/responsiveImage';
	import { PUBLIC_STATIC_ASSET_BASE_URL } from '$env/static/public';

	const intro = `${PUBLIC_STATIC_ASSET_BASE_URL}/illustrations/perspective-pour-ecole-architecture_main.jpg`;
</script>

<!-- Intro fullscreen -->
<main class="min-h-screen-ios relative min-h-screen">
	<img
		fetchpriority="high"
		sizes="max(100vw, {(100 * imageRatio(intro)).toFixed(1)}vh)"
		{...responsiveImage(intro)}
		alt="Peinture d'une perspective pour une école d'architecture"
		class="absolute inset-0 h-full w-full object-cover"
	/>
	<div class="h-24"></div>
	<div class="absolute bottom-10 flex w-full animate-bounce justify-center">
		<svg
			class="h-6 w-6 text-white"
			fill="none"
			stroke-linecap="round"
			stroke-linejoin="round"
			stroke-width="2"
			viewBox="0 0 24 24"
			stroke="currentColor"
			aria-hidden="true"
		>
			<path d="M19 14l-7 7m0 0l-7-7m7 7V3" />
		</svg>
	</div>
</main>

<Header withoutName={true} />

<Home />

<Footer />

<style>
	@supports (-webkit-touch-callout: none) {
		.min-h-screen {
			min-height: fit-content;
		}
	}
</style>

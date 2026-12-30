<script lang="ts">
	import Header from '$lib/components/Header.svelte';
	import '../../app.css';
	import { page } from '$app/stores';
	import Footer from '$lib/components/Footer.svelte';

	let { children } = $props();

	let isPaintingPage = $derived($page.url.pathname.startsWith('/painting/'));
	let isIllustrationPage = $derived($page.url.pathname.startsWith('/illustration/'));
</script>

{#if isPaintingPage || isIllustrationPage}
	{@render children()}
{:else}
	<!-- Keeps the footer at the bottom of the window when the page is short. -->
	<div class="flex min-h-svh flex-col">
		<div class="grow">
			<Header />
			{@render children()}
		</div>
		<div>
			<Footer />
		</div>
	</div>
{/if}

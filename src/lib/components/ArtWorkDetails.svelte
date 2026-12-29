<script lang="ts">
	import { type ArtWork, ArtWorkStatus } from '$lib/models/ArtWork';
	import ArtWorkViewer from '$lib/components/ArtWorkViewer.svelte';
	import { imageRatio, responsiveImage, squareSizes } from '$lib/responsiveImage';
	import { t } from '$lib/data/translations';

	let {
		artWork,
		showContact = true,
		lazy = false,
		previousPage,
		nextPage
	}: {
		artWork: ArtWork;
		showContact?: boolean;
		/** Set it when the artwork sits below the fold. */
		lazy?: boolean;
		previousPage: () => void;
		nextPage: () => void;
	} = $props();

	let canContact: boolean = $derived(showContact && (artWork.status === ArtWorkStatus.TO_SELL || !!artWork.printAvailable));
	let isViewerOpen = $state(false);
	let currentViewIndex = $state(0);
	const currentView = $derived(artWork.views[currentViewIndex]);
	const ratio = $derived(imageRatio(currentView));
	// Width of the image when the 84vh height limit applies.
	const maxHeightWidth = $derived(`${(84 * Math.min(ratio, 2)).toFixed(1)}vh`);
	const boxRatio = $derived(Math.min(Math.max(ratio, 0.5), 2));
	let viewerTrigger: HTMLButtonElement;
	let touchStartX = 0;

	function closeViewer() {
		isViewerOpen = false;
		// Safari does not focus a clicked button, so the dialog cannot always restore focus itself.
		viewerTrigger.focus();
	}

	function handleKeyDown(e: KeyboardEvent) {
		// The open viewer handles its own keys.
		if (isViewerOpen) return;

		if (e.key === 'ArrowLeft') {
			handleToLeft();
		} else if (e.key === 'ArrowRight') {
			handleToRight();
		}
	}

	function handleTouchStart(e: TouchEvent) {
		touchStartX = e.touches[0].clientX;
	}

	function handleTouchEnd(e: TouchEvent) {
		if (isViewerOpen) return;
		const touchEndX = e.changedTouches[0].clientX;
		const diff = touchEndX - touchStartX;
		const SWIPE_THRESHOLD = 160;

		if (diff > SWIPE_THRESHOLD) {
			handleToLeft();
		} else if (diff < -SWIPE_THRESHOLD) {
			handleToRight();
		}
	}

	function handleToRight() {
		if (currentViewIndex < artWork.views.length - 1) {
			currentViewIndex++;
		} else {
			nextPage();
		}
	}

	function handleToLeft() {
		if (currentViewIndex > 0) {
			currentViewIndex--;
		} else {
			previousPage();
		}
	}
</script>

<svelte:window on:keydown={handleKeyDown} ontouchstart={handleTouchStart} ontouchend={handleTouchEnd} />

<figure class="grid grid-cols-1 gap-4 md:grid-cols-10 md:gap-8">
	<div class="md:col-span-6">
		<!-- At most 84vh high, limited through the width so the box, and the icon in its corner, hug the image. -->
		<div class="mx-auto w-full" style="aspect-ratio: {boxRatio}; max-width: calc(84vh * {boxRatio})">
			<button
				bind:this={viewerTrigger}
				class="relative h-full w-full cursor-zoom-in border-0 bg-transparent p-0"
				onclick={() => (isViewerOpen = true)}
				aria-haspopup="dialog"
				aria-label="Afficher {artWork.title} en plein écran"
			>
				<img
					loading={lazy ? 'lazy' : 'eager'}
					fetchpriority={lazy ? 'auto' : 'high'}
					sizes="(min-width: 768px) min({maxHeightWidth}, 55vw, 870px), min({maxHeightWidth}, 90vw)"
					{...responsiveImage(currentView)}
					alt={artWork.title}
					class="h-full w-full object-contain"
				/>
				<span class="absolute bottom-3 right-3 flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white" aria-hidden="true">
					<svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
						<path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" />
					</svg>
				</span>
			</button>
		</div>
	</div>
	<figcaption class="flex flex-col md:col-span-4">
		<h1 class="mb-4 text-2xl font-medium md:text-4xl">{artWork.title}</h1>
		<time class="mb-2 text-gray-600">{artWork.year}</time>
		<p class="mb-2 italic text-gray-600">{artWork.technique}</p>
		{#if artWork.dimensions}
			<p class="mb-2 text-gray-600">{artWork.dimensions.height} × {artWork.dimensions.width} cm</p>
		{/if}
		<div class="flex items-center space-x-4">
			<div class="flex flex-wrap gap-2">
				{#if artWork.status === ArtWorkStatus.TO_SELL}
					<span class="inline-flex w-20 items-center justify-center rounded-full bg-lime-100 px-2.5 py-0.5 text-lime-700">
						<p class="whitespace-nowrap text-sm">À vendre</p>
					</span>
				{:else if artWork.status === ArtWorkStatus.BOOKED}
					<span class="inline-flex w-20 items-center justify-center rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-700">
						<p class="text-sm">Réservé</p>
					</span>
				{:else if artWork.status === ArtWorkStatus.SOLD}
					<span class="inline-flex w-20 items-center justify-center rounded-full bg-stone-100 px-2.5 py-0.5 text-stone-700">
						<p class="whitespace-nowrap text-sm">Vendu</p>
					</span>
				{/if}
				{#if artWork.printAvailable}
					<span class="inline-flex w-32 items-center justify-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-emerald-700">
						<p class="whitespace-nowrap text-sm">Print disponible</p>
					</span>
				{/if}
				{#if canContact}
					<a
						href="/contact"
						class="inline-flex items-center whitespace-nowrap rounded-full bg-gray-900 px-3 py-0.5 text-sm text-white transition-colors hover:bg-gray-700"
					>
						{$t('artWork.contact')}
					</a>
				{/if}
			</div>
		</div>
		<p class="mb-8 mt-4 text-base md:text-lg">{artWork.description}</p>
		{#if artWork.views.length > 1}
			<div class="flex gap-2 overflow-x-auto pb-4 pt-4 md:gap-4">
				{#each artWork.views as view, i}
					<button class="relative h-16 w-16 flex-shrink-0 first:ml-1 md:h-24 md:w-24" onclick={() => (currentViewIndex = i)} aria-label="Vue {i + 1}">
						<img
							loading="lazy"
							sizes="(min-width: 768px) {squareSizes(view, 96)}, {squareSizes(view, 64)}"
							{...responsiveImage(view)}
							alt=""
							class="h-full w-full rounded-md object-cover {currentViewIndex === i ? 'ring-2 ring-black' : ''}"
						/>
					</button>
				{/each}
			</div>
		{/if}
	</figcaption>
</figure>

{#if isViewerOpen}
	<ArtWorkViewer title={artWork.title} views={artWork.views} bind:currentViewIndex onclose={closeViewer} />
{/if}

<style>
	:global(body) {
		overflow-y: scroll;
	}
</style>

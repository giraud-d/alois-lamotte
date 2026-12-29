<script lang="ts">
	import { type ArtWork, ArtWorkStatus } from '$lib/models/ArtWork';
	import { page } from '$app/stores';
	import { writable } from 'svelte/store';
	import { onMount } from 'svelte';
	import { t } from '$lib/data/translations';

	let {
		artWork,
		isModalOpen = false,
		showContact = true,
		previousPage,
		nextPage
	}: {
		artWork: ArtWork;
		isModalOpen?: boolean;
		showContact?: boolean;
		previousPage: () => void;
		nextPage: () => void;
	} = $props();

	let currentPath: string = $derived($page.url.pathname);
	let canContact: boolean = $derived(showContact && (artWork.status === ArtWorkStatus.TO_SELL || !!artWork.printAvailable));
	let currentViewIndex = $state(0);
	let containerRatio = writable('1/1');
	let imgElement: HTMLImageElement;
	let touchStartX = 0;

	function openModal() {
		isModalOpen = true;
		document.body.classList.add('modal-open');
	}

	function closeModal() {
		isModalOpen = false;
		document.body.classList.remove('modal-open');
	}

	function handleKeyDown(e: KeyboardEvent) {
		// Enter on a focused link must follow the link, not open the fullscreen viewer.
		if (e.key === 'Enter' && e.target instanceof Element && e.target.closest('a')) return;

		if (e.key === 'ArrowLeft') {
			handleToLeft();
		} else if (e.key === 'ArrowRight') {
			handleToRight();
		} else if (e.key === 'Escape' && isModalOpen) {
			closeModal();
		} else if ((e.key === 'Enter' || e.key === ' ') && !isModalOpen) {
			openModal();
		}
	}

	function handleTouchStart(e: TouchEvent) {
		touchStartX = e.touches[0].clientX;
	}

	function handleTouchEnd(e: TouchEvent) {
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

	function handleImageLoad(e: Event) {
		const img = e.target as HTMLImageElement;
		const ratio = img.naturalWidth / img.naturalHeight;
		const limitedRatio = Math.min(Math.max(ratio, 0.5), 2);
		containerRatio.set(`${limitedRatio}/1`);
	}

	onMount(() => {
		if (imgElement?.complete) {
			handleImageLoad({ target: imgElement } as unknown as Event);
		}
	});
</script>

<svelte:head>
	{#if currentPath !== '/home' && currentPath !== '/'}
		<title>{artWork.title} - Aloïs Lamotte</title>
		<meta name="description" content="L'oeuvre {artWork.title} a été réalisée par l'artiste Aloïs Lamotte en {artWork.year}. {artWork.description}" />
	{/if}
</svelte:head>

<svelte:window on:keydown={handleKeyDown} ontouchstart={handleTouchStart} ontouchend={handleTouchEnd} />

<figure class="grid grid-cols-1 gap-4 md:grid-cols-10 md:gap-8">
	<div class="md:col-span-6">
		<div class="max-h-[84vh] w-full" style="aspect-ratio: {$containerRatio}">
			<button class="h-full w-full cursor-pointer border-0 bg-transparent p-0" onclick={openModal}>
				<img src={artWork.views[currentViewIndex]} alt={artWork.title} class="h-full w-full object-contain" bind:this={imgElement} onload={handleImageLoad} />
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
						<img src={view} alt="" class="h-full w-full rounded-md object-cover {currentViewIndex === i ? 'ring-2 ring-black' : ''}" />
					</button>
				{/each}
			</div>
		{/if}
	</figcaption>
</figure>

{#if isModalOpen}
	<dialog class="modal-backdrop fixed inset-0 z-50 flex h-screen w-screen items-center justify-center bg-black" aria-modal="true" open>
		<div class="flex h-full w-full cursor-default items-center justify-center border-0 bg-black p-4">
			<button
				class="absolute right-2 top-2 p-4 text-8xl text-white transition-opacity hover:opacity-75 md:right-4 md:top-4 md:p-8 md:text-8xl"
				onclick={closeModal}
				aria-label="Fermer"
			>
				&times;
			</button>
			<img src={artWork.views[currentViewIndex]} alt={artWork.title} class="max-h-[90vh] max-w-full object-contain" />
		</div>
	</dialog>
{/if}

<style>
	:global(body) {
		overflow-y: scroll;
	}

	.modal-backdrop {
		overscroll-behavior: none;
	}
</style>

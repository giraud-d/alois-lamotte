<script lang="ts">
	import { onMount } from 'svelte';
	import { sizedView } from '$lib/imageSizes';

	let {
		title,
		views,
		currentViewIndex = $bindable(),
		onclose
	}: {
		title: string;
		views: string[];
		currentViewIndex: number;
		onclose: () => void;
	} = $props();

	const WEB_LONG_EDGE = 1600;
	const STEP = 1.5;
	const CLICK_ZOOM = 3;
	const PAN_STEP = 80;
	const DRAG_THRESHOLD = 5;
	const SWIPE_THRESHOLD = 80;

	type Size = { width: number; height: number };

	let dialog: HTMLDialogElement;
	let stage: HTMLDivElement;
	let stageWidth = $state(0);
	let stageHeight = $state(0);

	let webSize = $state<Size | null>(null);
	let hdSize = $state<Size | null>(null);

	// Requested zoom and offset; the displayed values below are clamped to the image and the window.
	let wantedScale = $state(1);
	let wantedX = $state(0);
	let wantedY = $state(0);
	let animated = $state(true);

	const natural = $derived(hdSize ?? webSize);
	const fitted = $derived.by(() => {
		if (!natural) return { width: 0, height: 0 };
		const contain = Math.min(stageWidth / natural.width, stageHeight / natural.height);
		// Never enlarge past real pixels, except while a 1600 px version stands in for a larger original.
		const isStandIn = !hdSize && Math.max(natural.width, natural.height) >= WEB_LONG_EDGE;
		const ratio = isStandIn ? contain : Math.min(contain, 1);
		return { width: natural.width * ratio, height: natural.height * ratio };
	});
	const maxScale = $derived(natural && fitted.width ? Math.max(1, natural.width / fitted.width) : 1);
	const scale = $derived(clamp(wantedScale, 1, maxScale));
	const maxX = $derived(Math.max(0, (fitted.width * scale - stageWidth) / 2));
	const maxY = $derived(Math.max(0, (fitted.height * scale - stageHeight) / 2));
	const x = $derived(clamp(wantedX, -maxX, maxX));
	const y = $derived(clamp(wantedY, -maxY, maxY));

	const canZoom = $derived(maxScale > 1.05);
	const isZoomed = $derived(scale > 1);
	const status = $derived(`${views.length > 1 ? `Vue ${currentViewIndex + 1} sur ${views.length}, ` : ''}zoom ${Math.round(scale * 100)} %`);

	function clamp(value: number, min: number, max: number) {
		return Math.min(Math.max(value, min), max);
	}

	/** Zoom while keeping the point (px, py), measured from the stage centre, under the pointer. */
	function zoomTo(target: number, px = 0, py = 0) {
		const next = clamp(target, 1, maxScale);
		const factor = next / scale;
		wantedX = px - (px - x) * factor;
		wantedY = py - (py - y) * factor;
		wantedScale = next;
	}

	function panBy(dx: number, dy: number) {
		wantedX = clamp(x + dx, -maxX, maxX);
		wantedY = clamp(y + dy, -maxY, maxY);
	}

	function showView(index: number) {
		const next = (index + views.length) % views.length;
		if (next === currentViewIndex) return;
		webSize = null;
		hdSize = null;
		wantedScale = 1;
		wantedX = 0;
		wantedY = 0;
		currentViewIndex = next;
	}

	function fromCentre(clientX: number, clientY: number) {
		const rect = stage.getBoundingClientRect();
		return { px: clientX - rect.left - rect.width / 2, py: clientY - rect.top - rect.height / 2 };
	}

	function naturalSize(e: Event): Size {
		const img = e.currentTarget as HTMLImageElement;
		return { width: img.naturalWidth, height: img.naturalHeight };
	}

	function handleKeyDown(e: KeyboardEvent) {
		// Leave browser shortcuts such as Ctrl + and Alt ← alone.
		if (e.ctrlKey || e.metaKey || e.altKey) return;
		const actions: Record<string, () => void> = {
			'+': () => zoomTo(scale * STEP),
			'=': () => zoomTo(scale * STEP),
			'-': () => zoomTo(scale / STEP),
			'0': () => zoomTo(1),
			ArrowLeft: () => (isZoomed ? panBy(PAN_STEP, 0) : showView(currentViewIndex - 1)),
			ArrowRight: () => (isZoomed ? panBy(-PAN_STEP, 0) : showView(currentViewIndex + 1)),
			ArrowUp: () => panBy(0, PAN_STEP),
			ArrowDown: () => panBy(0, -PAN_STEP)
		};
		const action = actions[e.key];
		if (!action) return;
		e.preventDefault();
		animated = true;
		action();
	}

	function handleWheel(e: WheelEvent) {
		e.preventDefault();
		animated = false;
		const pixels = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * 16 : e.deltaY;
		const { px, py } = fromCentre(e.clientX, e.clientY);
		// Trackpad pinches arrive as Ctrl + wheel, with much smaller deltas.
		zoomTo(scale * Math.exp(-pixels * (e.ctrlKey ? 0.01 : 0.002)), px, py);
	}

	const pointers = new Map<number, { x: number; y: number }>();
	let start = { x: 0, y: 0 };
	let hasMoved = false;

	function handlePointerDown(e: PointerEvent) {
		if (e.button !== 0) return;
		stage.setPointerCapture(e.pointerId);
		pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (pointers.size === 1) {
			start = { x: e.clientX, y: e.clientY };
			hasMoved = false;
		} else {
			hasMoved = true;
		}
	}

	function handlePointerMove(e: PointerEvent) {
		const previous = pointers.get(e.pointerId);
		if (!previous) return;
		const current = { x: e.clientX, y: e.clientY };

		if (pointers.size === 1) {
			if (!hasMoved && Math.hypot(current.x - start.x, current.y - start.y) < DRAG_THRESHOLD) return;
			hasMoved = true;
			animated = false;
			panBy(current.x - previous.x, current.y - previous.y);
		} else {
			const other = [...pointers].find(([id]) => id !== e.pointerId)![1];
			const before = Math.hypot(previous.x - other.x, previous.y - other.y);
			const after = Math.hypot(current.x - other.x, current.y - other.y);
			const { px, py } = fromCentre((current.x + other.x) / 2, (current.y + other.y) / 2);
			animated = false;
			if (before > 0) zoomTo((scale * after) / before, px, py);
		}
		pointers.set(e.pointerId, current);
	}

	function handlePointerUp(e: PointerEvent) {
		if (!pointers.delete(e.pointerId) || pointers.size > 0) return;
		animated = true;
		if (!hasMoved) {
			const { px, py } = fromCentre(e.clientX, e.clientY);
			zoomTo(isZoomed ? 1 : CLICK_ZOOM, px, py);
			return;
		}
		const swipe = e.clientX - start.x;
		if (e.pointerType === 'touch' && !isZoomed && Math.abs(swipe) > SWIPE_THRESHOLD) {
			showView(currentViewIndex + (swipe > 0 ? -1 : 1));
		}
	}

	onMount(() => dialog.showModal());

	const button = 'flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-black/60 text-2xl text-white transition-opacity hover:opacity-75';
</script>

<svelte:window onkeydown={handleKeyDown} />

<dialog
	bind:this={dialog}
	{onclose}
	aria-label="{title}, plein écran"
	class="m-0 h-[100dvh] max-h-none w-screen max-w-none overscroll-none bg-black p-0 text-white backdrop:bg-black"
>
	<div class="flex h-full flex-col">
		<!-- Mouse and touch shortcuts only: the buttons and keys below offer the same actions. -->
		<div
			bind:this={stage}
			bind:clientWidth={stageWidth}
			bind:clientHeight={stageHeight}
			role="presentation"
			data-testid="viewer-stage"
			class="relative flex min-h-0 flex-1 touch-none select-none items-center justify-center overflow-hidden {isZoomed
				? 'cursor-grab active:cursor-grabbing'
				: canZoom
					? 'cursor-zoom-in'
					: ''}"
			onwheel={handleWheel}
			onpointerdown={handlePointerDown}
			onpointermove={handlePointerMove}
			onpointerup={handlePointerUp}
			onpointercancel={(e) => pointers.delete(e.pointerId)}
		>
			{#key currentViewIndex}
				<div
					class="relative flex-shrink-0 {animated ? 'transition-transform duration-300 motion-reduce:transition-none' : ''}"
					style="width: {fitted.width}px; height: {fitted.height}px; transform: translate({x}px, {y}px) scale({scale})"
				>
					<img
						src={sizedView(views[currentViewIndex], 'web')}
						alt={title}
						draggable="false"
						class="absolute inset-0 h-full w-full"
						onload={(e) => (webSize = naturalSize(e))}
					/>
					<!-- The original is only requested here, once the viewer is open. -->
					<img
						src={views[currentViewIndex]}
						alt=""
						draggable="false"
						class="absolute inset-0 h-full w-full transition-opacity duration-300 {hdSize ? 'opacity-100' : 'opacity-0'}"
						onload={(e) => (hdSize = naturalSize(e))}
					/>
				</div>
			{/key}
		</div>

		<button class="{button} absolute right-3 top-3 text-4xl" onclick={() => dialog.close()} aria-label="Fermer">&times;</button>

		<div class="flex h-[72px] flex-shrink-0 items-center gap-3 px-3">
			{#if views.length > 1}
				<button class={button} onclick={() => showView(currentViewIndex - 1)} aria-label="Vue précédente">←</button>
				<div class="flex min-w-0 gap-2 overflow-x-auto p-1">
					{#each views as view, i}
						<button
							class="h-11 w-11 flex-shrink-0 rounded {currentViewIndex === i ? 'ring-2 ring-white' : 'opacity-60 hover:opacity-100'}"
							onclick={() => showView(i)}
							aria-label="Vue {i + 1}"
							aria-current={currentViewIndex === i}
						>
							<img src={sizedView(view, 'thumb')} alt="" class="h-full w-full rounded object-cover" />
						</button>
					{/each}
				</div>
				<button class={button} onclick={() => showView(currentViewIndex + 1)} aria-label="Vue suivante">→</button>
			{/if}
			{#if canZoom}
				<div class="ml-auto flex">
					<button class="{button} aria-disabled:opacity-40" onclick={() => zoomTo(scale / STEP)} aria-disabled={!isZoomed} aria-label="Dézoomer">−</button>
					<button class="{button} aria-disabled:opacity-40" onclick={() => zoomTo(scale * STEP)} aria-disabled={scale >= maxScale} aria-label="Zoomer">+</button
					>
				</div>
			{/if}
		</div>
		<p class="sr-only" role="status">{status}</p>
	</div>
</dialog>

<style>
	:global(body:has(dialog[open])) {
		overflow: hidden;
	}
</style>

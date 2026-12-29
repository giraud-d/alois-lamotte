<script lang="ts">
	import Seo from '$lib/components/Seo.svelte';
	import Main from '$lib/components/Main.svelte';
	import { responsiveImage } from '$lib/responsiveImage';
	import { PUBLIC_STATIC_ASSET_BASE_URL } from '$env/static/public';
</script>

<Seo
	title="À propos - Aloïs Lamotte"
	description="Page dédiée à la description de l'artiste Aloïs Lamotte"
	image={`${PUBLIC_STATIC_ASSET_BASE_URL}/paintings/perception_preview.jpg`}
/>

<Main>
	<div class="flex flex-col items-center gap-4 p-4 sm:flex-row md:gap-x-8 md:p-8 lg:items-start">
		<figure class="w-full basis-full sm:basis-1/2 lg:basis-2/5 2xl:basis-1/3">
			<img
				sizes="(min-width: 1536px) 480px, (min-width: 1024px) 37vw, (min-width: 640px) 48vw, 92vw"
				{...responsiveImage(`${PUBLIC_STATIC_ASSET_BASE_URL}/paintings/perception_main.jpg`)}
				alt="Auto portrait d'Aloïs Lamotte"
				class="h-auto w-full rounded-2xl object-cover"
			/>
		</figure>
		<section class="basis-full sm:basis-1/2 lg:basis-3/5 2xl:basis-2/3">
			<h1 class="pb-8 pt-2 text-center text-3xl font-medium sm:pb-16 sm:text-5xl">À propos de moi</h1>
			<p class="pt-2">Bonjour,</p>
			<p class="pt-2">
				Je suis architecte DE, designer, et artiste française basée en Bretagne dans le Morbihan. Mon travail pluridisciplinaire vise à améliorer le quotidien à
				travers l'architecture, le design, et l'art. Mes œuvres sont inspirées par des souvenirs altérés et des visions colorées, que j'explore via des
				expérimentations formelles et matérielles, intégrant parfois des matériaux biosourcés dans mes peintures. Mon univers oscille entre expressionnisme
				abstrait et illustrations surréalistes oniriques, offrant une interprétation unique de la réalité.
			</p>
			<p class="pt-2">Bienvenue dans mon univers créatif.</p>
		</section>
	</div>
</Main>

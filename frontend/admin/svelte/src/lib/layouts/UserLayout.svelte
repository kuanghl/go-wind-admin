<script lang="ts">
	import type { Snippet } from 'svelte';
	import { env } from '#lib/core/env.js';

	let { children }: { children: Snippet } = $props();
</script>

<div class="flex min-h-screen w-full items-center justify-center bg-background p-4">
	<div class="flex w-full max-w-[920px] overflow-hidden rounded-[var(--gowind-radius-auth)] bg-card shadow-card">
		<div class="hidden w-1/2 flex-col justify-between bg-primary p-8 text-primary-foreground md:flex">
			<div class="text-lg font-semibold">{env.appTitle}</div>
			<div class="text-sm opacity-80">Svelte 5 · SvelteKit SPA · Tailwind v4</div>
		</div>
		<div class="flex w-full flex-col justify-center p-6 md:w-1/2 md:p-8">
			{@render children()}
		</div>
	</div>
</div>

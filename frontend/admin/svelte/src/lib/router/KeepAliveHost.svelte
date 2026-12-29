<script lang="ts">
	import PageHost from './PageHost.svelte';
	import { preferences } from '#lib/core/preferences.svelte.js';
	import type { PageLoader } from './pages.js';
	import {
		ensureCachedPage,
		keepAliveState,
	} from '#lib/stores/keepalive.svelte.js';

	let {
		path,
		loader,
		keepAlive = false,
	}: {
		path: string;
		loader: PageLoader;
		keepAlive?: boolean;
	} = $props();

	$effect.pre(() => {
		if (keepAlive) ensureCachedPage(path, loader);
	});
</script>

{#each keepAliveState.entries as entry (entry.path)}
	<div
		class={entry.path === path
			? `block h-full ${preferences.pageTransition ? 'page-transition-fade' : ''}`
			: 'hidden'}
	>
		<PageHost loader={entry.loader} />
	</div>
{/each}

{#if !keepAlive}
	<div class={preferences.pageTransition ? 'page-transition-fade h-full' : 'h-full'}>
		<PageHost {loader} />
	</div>
{/if}

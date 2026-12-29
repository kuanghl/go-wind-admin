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

	const transitionClass = $derived(
		preferences.pageTransition ? `page-transition-${preferences.pageTransitionName}` : '',
	);

	$effect.pre(() => {
		if (keepAlive) ensureCachedPage(path, loader);
	});
</script>

{#each keepAliveState.entries as entry (entry.path)}
	<div class={entry.path === path ? `block h-full ${transitionClass}` : 'hidden'}>
		<PageHost loader={entry.loader} />
	</div>
{/each}

{#if !keepAlive}
	{#key path}
		<div class="h-full {transitionClass}">
			<PageHost {loader} />
		</div>
	{/key}
{/if}

<script lang="ts">
	import type { MenuNode } from '#lib/router/access.js';
	import SiderMenuItem from './SiderMenuItem.svelte';

	let { menus }: { menus: MenuNode[] } = $props();
</script>

<nav class="flex flex-col gap-0.5 px-2" aria-label="Main navigation">
	{#each menus as node (node.fullPath)}
		<SiderMenuItem {node} />
	{/each}
</nav>

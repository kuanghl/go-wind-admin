<script lang="ts">
	import { page } from '$app/state';
	import type { MenuNode } from '#lib/router/access.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import SiderMenuItem from './SiderMenuItem.svelte';

	let {
		node,
		depth = 0,
	}: {
		node: MenuNode;
		depth?: number;
	} = $props();

	let expanded = $state(true);

	const pathname = $derived(page.url.pathname);
	const hasChildren = $derived(!!node.children && node.children.length > 0);
	const active = $derived(
		hasChildren
			? !!pathname && (pathname === node.fullPath || pathname.startsWith(`${node.fullPath}/`))
			: pathname === node.fullPath,
	);
	const title = $derived(node.title ? t(node.title) : node.fullPath);
</script>

{#if hasChildren}
	<div>
		<button
			type="button"
			class="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors {active
				? 'text-primary'
				: 'text-gowind-regular hover:bg-muted'}"
			onclick={() => (expanded = !expanded)}
		>
			{#if node.icon}
				<AppIcon name={node.icon} size={16} />
			{/if}
			<span class="flex-1 truncate">{title}</span>
			<AppIcon name={expanded ? 'chevron-down' : 'chevron-right'} size={14} />
		</button>
		{#if expanded}
			<div class="pt-0.5">
				{#each node.children ?? [] as child (child.fullPath)}
					<div class={depth === 0 ? 'pl-3' : ''}>
						<SiderMenuItem node={child} depth={depth + 1} />
					</div>
				{/each}
			</div>
		{/if}
	</div>
{:else}
	<a
		href={node.fullPath}
		class="flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors {active
			? 'bg-accent font-medium text-primary'
			: 'text-gowind-regular hover:bg-muted'}"
	>
		{#if node.icon}
			<AppIcon name={node.icon} size={16} />
		{:else}
			<span class="inline-block size-4"></span>
		{/if}
		<span class="truncate">{title}</span>
	</a>
{/if}

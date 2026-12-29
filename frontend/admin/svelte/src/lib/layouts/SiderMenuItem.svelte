<script lang="ts">
	import { page } from '$app/state';
	import type { MenuNode } from '#lib/router/access.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { setSidebarCollapsed } from '#lib/core/preferences.svelte.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import SiderMenuItem from './SiderMenuItem.svelte';

	let {
		node,
		depth = 0,
		collapsed = false,
		styleType = 'rounded',
		openPaths = [],
		openPath,
		togglePath,
	}: {
		node: MenuNode;
		depth?: number;
		collapsed?: boolean;
		styleType?: 'rounded' | 'plain';
		openPaths?: string[];
		openPath: (path: string) => void;
		togglePath: (path: string) => void;
	} = $props();

	const pathname = $derived(page.url.pathname);
	const hasChildren = $derived(!!node.children && node.children.length > 0);
	function subtreeContains(item: MenuNode, target: string): boolean {
		if (item.fullPath === target) return true;
		return (item.children ?? []).some((child) => subtreeContains(child, target));
	}
	const active = $derived(
		hasChildren
			? !!pathname && subtreeContains(node, pathname)
			: pathname === node.fullPath,
	);
	const expanded = $derived(openPaths.includes(node.fullPath));
	const title = $derived(node.title ? t(node.title) : node.fullPath);
	const compact = $derived(collapsed && depth === 0);
	const iconName = $derived(node.icon || (hasChildren ? 'folder' : 'file'));
	const radius = $derived(styleType === 'rounded' ? 'rounded-lg' : 'rounded-none');
	const activeClass = $derived(
		styleType === 'plain'
			? 'border-l-2 border-primary bg-primary/5 text-gowind-primary'
			: 'bg-primary/10 text-gowind-primary',
	);
</script>

{#if compact}
	{#if hasChildren}
		<button
			type="button"
			title={title}
			aria-label={title}
			aria-expanded="false"
			class="flex size-9 items-center justify-center {radius} transition-colors duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none {active
				? activeClass
				: 'text-gowind-regular hover:bg-muted hover:text-foreground'}"
			onclick={() => {
				openPath(node.fullPath);
				setSidebarCollapsed(false);
			}}
		>
			<AppIcon name={iconName} size={18} />
		</button>
	{:else}
		<a
			href={node.fullPath}
			title={title}
			aria-label={title}
			aria-current={active ? 'page' : undefined}
			class="flex size-9 items-center justify-center {radius} transition-colors duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none {active
				? `${activeClass} font-medium`
				: 'text-gowind-regular hover:bg-muted hover:text-foreground'}"
		>
			<AppIcon name={iconName} size={18} />
		</a>
	{/if}
{:else if hasChildren}
	<div>
		<button
			type="button"
			aria-expanded={expanded}
			class="flex min-h-11 w-full items-center gap-2.5 {radius} px-2.5 py-2 text-left text-sm transition-colors duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:min-h-9 {active
				? `font-medium ${activeClass}`
				: 'text-gowind-regular hover:bg-muted hover:text-foreground'}"
			onclick={() => togglePath(node.fullPath)}
		>
			<span class="flex size-4 shrink-0 items-center justify-center">
				<AppIcon name={iconName} size={16} />
			</span>
			<span class="min-w-0 flex-1 truncate">{title}</span>
			<AppIcon
				name={expanded ? 'chevron-down' : 'chevron-right'}
				size={14}
				class="shrink-0 text-gowind-secondary"
			/>
		</button>
		{#if expanded}
			<div class="mt-0.5 flex flex-col gap-0.5 border-l border-border/70 pl-2 {depth === 0 ? 'ml-4' : 'ml-3'}">
				{#each node.children ?? [] as child (child.fullPath)}
					<SiderMenuItem
						node={child}
						depth={depth + 1}
						collapsed={false}
						{styleType}
						{openPaths}
						{openPath}
						{togglePath}
					/>
				{/each}
			</div>
		{/if}
	</div>
{:else if !collapsed}
	<a
		href={node.fullPath}
		aria-current={active ? 'page' : undefined}
		class="flex min-h-11 items-center gap-2.5 {radius} px-2.5 py-2 text-sm transition-colors duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:min-h-9 {active
			? `font-medium ${activeClass}`
			: 'text-gowind-regular hover:bg-muted hover:text-foreground'}"
	>
		<span class="flex size-4 shrink-0 items-center justify-center">
			<AppIcon name={iconName} size={16} />
		</span>
		<span class="min-w-0 flex-1 truncate">{title}</span>
	</a>
{/if}

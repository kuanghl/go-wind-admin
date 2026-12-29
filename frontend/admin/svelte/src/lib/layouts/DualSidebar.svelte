<script lang="ts">
	import { page } from '$app/state';
	import type { MenuNode } from '#lib/router/access.js';
	import { preferences } from '#lib/core/preferences.svelte.js';
	import { env } from '#lib/core/env.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import SiderMenu from './SiderMenu.svelte';

	let {
		menus,
		activeTop,
		secondaryItems,
		collapsed = false,
	}: {
		menus: MenuNode[];
		activeTop?: MenuNode;
		secondaryItems: MenuNode[];
		collapsed?: boolean;
	} = $props();

	const RAIL_WIDTH = 64;
	const pathname = $derived(page.url.pathname);
	const expandedWidth = $derived(Math.max(160, preferences.sidebarWidth - RAIL_WIDTH));
	const showPanel = $derived(!collapsed && !!activeTop && secondaryItems.length > 0);

	function firstLeaf(item: MenuNode): MenuNode | null {
		if (!item.children?.length) return item;
		for (const child of item.children) {
			const leaf = firstLeaf(child);
			if (leaf) return leaf;
		}
		return null;
	}

	function leafPath(item: MenuNode): string {
		return firstLeaf(item)?.fullPath ?? item.fullPath;
	}

	function titleOf(node: MenuNode): string {
		return node.title ? t(node.title) : node.fullPath;
	}

	function isActive(item: MenuNode): boolean {
		if (activeTop?.fullPath === item.fullPath) return true;
		if (item.fullPath === pathname) return true;
		return (item.children ?? []).some((child) => subtreeContains(child, pathname));
	}

	function subtreeContains(item: MenuNode, target: string): boolean {
		if (item.fullPath === target) return true;
		return (item.children ?? []).some((child) => subtreeContains(child, target));
	}
</script>

<div class="flex h-full shrink-0 border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
	<div class="flex w-16 shrink-0 flex-col border-r border-sidebar-border">
		<div class="flex h-[var(--layout-topbar-height)] shrink-0 items-center justify-center border-b border-sidebar-border">
			<a
				href="/"
				class="flex size-9 items-center justify-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
				aria-label={env.appTitle}
				title={env.appTitle}
			>
				<img src="/favicon.svg" alt="" width="28" height="28" class="size-7 rounded-lg" aria-hidden="true" />
			</a>
		</div>
		<nav class="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overflow-x-hidden px-1 py-2" aria-label={t('layout.mainNav')}>
			{#each menus as item (item.fullPath)}
				<a
					href={leafPath(item)}
					title={titleOf(item)}
					aria-label={titleOf(item)}
					aria-current={isActive(item) ? 'page' : undefined}
					class="flex min-h-14 w-full shrink-0 flex-col items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-center transition-colors duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none {isActive(
						item,
					)
						? 'bg-primary/10 text-gowind-primary'
						: 'text-gowind-secondary hover:bg-muted hover:text-foreground'}"
				>
					<AppIcon name={item.icon || 'file'} size={18} />
					<span class="w-full truncate text-[10px] leading-tight">{titleOf(item)}</span>
				</a>
			{/each}
		</nav>
	</div>
	{#if showPanel && activeTop}
		<div class="flex min-w-0 flex-col overflow-hidden" style="width: {expandedWidth}px;">
			<div class="flex h-[var(--layout-topbar-height)] shrink-0 items-center border-b border-sidebar-border px-3.5 text-sm font-semibold text-gowind-primary">
				<span class="truncate">{titleOf(activeTop)}</span>
			</div>
			<div class="min-h-0 flex-1 overflow-y-auto py-2">
				<SiderMenu
					menus={secondaryItems}
					collapsed={false}
					styleType={preferences.menuStyle}
					accordion={preferences.menuAccordion}
				/>
			</div>
		</div>
	{/if}
</div>

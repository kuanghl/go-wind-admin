<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import type { MenuNode } from '#lib/router/access.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { preferences } from '#lib/core/preferences.svelte.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';

	let {
		menus,
		mode = 'header',
	}: {
		menus: MenuNode[];
		mode?: 'header' | 'mixed';
	} = $props();

	const pathname = $derived(page.url.pathname);
	let containerEl = $state<HTMLDivElement | null>(null);
	let measureEl = $state<HTMLDivElement | null>(null);
	let containerWidth = $state(0);
	let visibleCount = $state(999);

	function subtreeContains(item: MenuNode, target: string): boolean {
		if (item.fullPath === target) return true;
		return (item.children ?? []).some((child) => subtreeContains(child, target));
	}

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

	function isActive(node: MenuNode): boolean {
		return pathname === node.fullPath || subtreeContains(node, pathname);
	}

	const itemRadius = $derived(preferences.menuStyle === 'rounded' ? 'rounded-lg' : 'rounded-md');
	const visibleMenus = $derived(menus.slice(0, visibleCount));
	const overflowMenus = $derived(menus.slice(visibleCount));
	const menuSignature = $derived(
		`${preferences.menuStyle}:${menus.map((node) => `${node.fullPath}:${titleOf(node)}`).join('|')}`,
	);

	$effect(() => {
		const el = containerEl;
		if (!el) return;
		const update = () => {
			containerWidth = el.clientWidth;
		};
		update();
		if (typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(update);
		observer.observe(el);
		return () => observer.disconnect();
	});

	$effect(() => {
		menuSignature;
		containerWidth;
		const raf = requestAnimationFrame(() => {
			if (!measureEl) return;
			const widths = Array.from(measureEl.children).map(
				(child) => (child as HTMLElement).getBoundingClientRect().width,
			);
			const gap = 4;
			const total =
				widths.reduce((sum, width) => sum + width, 0) + gap * Math.max(0, widths.length - 1);
			if (total <= containerWidth || widths.length === 0) {
				visibleCount = menus.length;
				return;
			}
			const moreWidth = 88;
			const available = Math.max(120, containerWidth - moreWidth);
			let used = 0;
			let count = 0;
			for (const width of widths) {
				const next = used + (count > 0 ? gap : 0) + width;
				if (next > available) break;
				used = next;
				count += 1;
			}
			visibleCount = Math.max(1, count);
		});
		return () => cancelAnimationFrame(raf);
	});
</script>

{#snippet menuItems(nodes: MenuNode[])}
	{#each nodes as node (node.fullPath)}
		{#if node.children?.length}
			<DropdownMenu.Sub>
				<DropdownMenu.SubTrigger>
					<AppIcon name={node.icon || 'folder'} size={14} />
					<span class="truncate">{titleOf(node)}</span>
				</DropdownMenu.SubTrigger>
				<DropdownMenu.SubContent class="w-auto min-w-44">
					{@render menuItems(node.children)}
				</DropdownMenu.SubContent>
			</DropdownMenu.Sub>
		{:else}
			<DropdownMenu.Item onSelect={() => goto(node.fullPath)}>
				<AppIcon name={node.icon || 'file'} size={14} />
				<span class="truncate">{titleOf(node)}</span>
			</DropdownMenu.Item>
		{/if}
	{/each}
{/snippet}

{#snippet measureItem(node: MenuNode)}
	<span
		class="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap px-2.5 text-sm font-medium {itemRadius}"
	>
		<AppIcon name={node.icon || 'file'} size={15} />
		<span>{titleOf(node)}</span>
		{#if mode !== 'mixed' && node.children?.length}
			<AppIcon name="chevron-down" size={13} />
		{/if}
	</span>
{/snippet}

<div
	bind:this={containerEl}
	class="relative hidden min-w-0 flex-1 items-center gap-1 lg:flex"
>
	<nav aria-label={t('layout.mainNav')} class="flex min-w-0 flex-1 items-center gap-1 overflow-hidden">
		{#each visibleMenus as node (node.fullPath)}
			{#if mode === 'mixed'}
				<a
					href={leafPath(node)}
					aria-current={isActive(node) ? 'page' : undefined}
					class="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap px-2.5 text-sm font-medium transition-colors duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none {itemRadius} {isActive(
						node,
					)
						? 'bg-primary/10 text-gowind-primary'
						: 'text-gowind-regular hover:bg-muted hover:text-foreground'}"
					onclick={(event) => {
						event.preventDefault();
						void goto(leafPath(node));
					}}
				>
					<AppIcon name={node.icon || 'file'} size={15} />
					<span>{titleOf(node)}</span>
				</a>
			{:else if node.children?.length}
				<DropdownMenu.Root>
					<DropdownMenu.Trigger>
						{#snippet child({ props })}
							<button
								{...props}
								type="button"
								class="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap px-2.5 text-sm font-medium transition-colors duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none {itemRadius} {isActive(
									node,
								)
									? 'bg-primary/10 text-gowind-primary'
									: 'text-gowind-regular hover:bg-muted hover:text-foreground'}"
							>
								<AppIcon name={node.icon || 'folder'} size={15} />
								<span>{titleOf(node)}</span>
								<AppIcon name="chevron-down" size={13} class="text-gowind-secondary" />
							</button>
						{/snippet}
					</DropdownMenu.Trigger>
					<DropdownMenu.Content align="start" class="w-auto min-w-44">
						{@render menuItems(node.children)}
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			{:else}
				<a
					href={node.fullPath}
					aria-current={isActive(node) ? 'page' : undefined}
					class="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap px-2.5 text-sm font-medium transition-colors duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none {itemRadius} {isActive(
						node,
					)
						? 'bg-primary/10 text-gowind-primary'
						: 'text-gowind-regular hover:bg-muted hover:text-foreground'}"
					onclick={(event) => {
						event.preventDefault();
						void goto(node.fullPath);
					}}
				>
					<AppIcon name={node.icon || 'file'} size={15} />
					<span>{titleOf(node)}</span>
				</a>
			{/if}
		{/each}
	</nav>

	{#if overflowMenus.length > 0}
		<DropdownMenu.Root>
			<DropdownMenu.Trigger>
				{#snippet child({ props })}
					<button
						{...props}
						type="button"
						class="inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap px-2.5 text-sm font-medium text-gowind-regular transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none {itemRadius}"
						aria-label={t('layout.moreNav')}
					>
						<span>{t('layout.moreNav')}</span>
						<AppIcon name="chevron-down" size={13} />
					</button>
				{/snippet}
			</DropdownMenu.Trigger>
			<DropdownMenu.Content align="end" class="w-auto min-w-44">
				{@render menuItems(overflowMenus)}
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	{/if}

	<div
		bind:this={measureEl}
		class="pointer-events-none invisible absolute top-0 left-0 flex w-max items-center gap-1"
		aria-hidden="true"
	>
		{#each menus as node (node.fullPath)}
			{@render measureItem(node)}
		{/each}
	</div>
</div>

<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import {
		tabState,
		closeTab,
		closeLeftTabs,
		closeRightTabs,
		closeOtherTabs,
		closeAllTabs,
		togglePinTab,
		reorderTabs,
		restoreTabs,
		clearPersistedTabs,
		type TabItem,
	} from '#lib/stores/tabs.svelte.js';
	import { dropCachedPage } from '#lib/stores/keepalive.svelte.js';
	import { refreshPage } from '#lib/stores/page-refresh.svelte.js';
	import { preferences } from '#lib/core/preferences.svelte.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import AppIcon from '#lib/components/AppIcon.svelte';

	interface TabAction {
		key: string;
		label: string;
		icon: string;
		disabled?: boolean;
		separatorBefore?: boolean;
		onSelect: () => void;
	}

	const pathname = $derived(page.url.pathname);
	let menu = $state<{ path: string; x: number; y: number } | null>(null);
	let menuEl = $state<HTMLDivElement | null>(null);
	let dragIndex = $state<number | null>(null);
	let dragOverIndex = $state<number | null>(null);
	let isFullscreen = $state(false);

	const tl = (key: string) => t(`layout.tabs.${key}`);

	function titleOf(title: string | undefined, path: string): string {
		return title ? t(title) : path;
	}

	function activate(path: string): void {
		if (path && path !== pathname) void goto(path);
	}

	function dropRemovedPaths(before: string[]): void {
		const current = new Set(tabState.tabs.map((tab) => tab.path));
		for (const path of before) {
			if (!current.has(path)) dropCachedPage(path);
		}
	}

	function closeAndNavigate(path: string): void {
		const wasActive = tabState.active === path || pathname === path;
		const next = closeTab(path);
		dropCachedPage(path);
		if (wasActive) void goto(next ?? '/');
	}

	function handleTabClose(path: string, event: MouseEvent): void {
		event.stopPropagation();
		closeAndNavigate(path);
	}

	function reloadTab(path: string): void {
		if (path === pathname) refreshPage(path);
		else dropCachedPage(path);
	}

	function toggleFullscreen(): void {
		if (!document.fullscreenElement) {
			document.documentElement.requestFullscreen().catch((error) => {
				console.warn('[TabsBar] request fullscreen failed:', error);
			});
		} else {
			document.exitFullscreen().catch((error) => {
				console.warn('[TabsBar] exit fullscreen failed:', error);
			});
		}
	}

	function openInNewWindow(path: string): void {
		window.open(path, '_blank', 'noopener,noreferrer');
	}

	function handleCloseLeft(path: string): void {
		const before = tabState.tabs.map((tab) => tab.path);
		closeLeftTabs(path);
		dropRemovedPaths(before);
		if (pathname !== path) void goto(path);
	}

	function handleCloseRight(path: string): void {
		const before = tabState.tabs.map((tab) => tab.path);
		closeRightTabs(path);
		dropRemovedPaths(before);
		if (pathname !== path) void goto(path);
	}

	function handleCloseOthers(path: string): void {
		const before = tabState.tabs.map((tab) => tab.path);
		closeOtherTabs(path);
		dropRemovedPaths(before);
		if (pathname !== path) void goto(path);
	}

	function handleCloseAll(): void {
		const before = tabState.tabs.map((tab) => tab.path);
		const next = closeAllTabs();
		dropRemovedPaths(before);
		if (next) void goto(next);
		else if (pathname === '/') return;
		else {
			const activeExists = tabState.tabs.some((tab) => tab.path === tabState.active);
			if (!activeExists) void goto('/');
		}
	}

	function actionsFor(path: string): TabAction[] {
		const index = tabState.tabs.findIndex((tab) => tab.path === path);
		const tab = tabState.tabs[index];
		if (!tab) return [];
		const closable = !tab.affix;
		const actions: TabAction[] = [
			{
				key: 'close',
				label: tl('closeCurrent'),
				icon: 'x',
				disabled: !closable,
				onSelect: () => closeAndNavigate(path),
			},
			{
				key: 'pin',
				label: tab.pinned ? tl('unpin') : tl('pin'),
				icon: tab.pinned ? 'pin-off' : 'pin',
				onSelect: () => togglePinTab(path),
			},
			{
				key: 'reload',
				label: tl('refresh'),
				icon: 'refresh-cw',
				separatorBefore: true,
				onSelect: () => reloadTab(path),
			},
			{
				key: 'maximize',
				label: isFullscreen ? tl('exitMaximize') : tl('maximize'),
				icon: isFullscreen ? 'minimize-2' : 'maximize-2',
				onSelect: toggleFullscreen,
			},
			{
				key: 'newWindow',
				label: tl('openNewWindow'),
				icon: 'external-link',
				onSelect: () => openInNewWindow(path),
			},
		];
		if (tabState.tabs.length > 1) {
			const hasOtherClosable = tabState.tabs.some(
				(entry) => entry.path !== path && !entry.affix,
			);
			actions.push(
				{
					key: 'closeLeft',
					label: tl('closeLeft'),
					icon: 'chevron-left',
					disabled: index === 0,
					separatorBefore: true,
					onSelect: () => handleCloseLeft(path),
				},
				{
					key: 'closeRight',
					label: tl('closeRight'),
					icon: 'chevron-right',
					disabled: index === tabState.tabs.length - 1,
					onSelect: () => handleCloseRight(path),
				},
				{
					key: 'closeOthers',
					label: tl('closeOthers'),
					icon: 'circle-x',
					disabled: !hasOtherClosable,
					onSelect: () => handleCloseOthers(path),
				},
				{
					key: 'closeAll',
					label: tl('closeAll'),
					icon: 'x',
					onSelect: handleCloseAll,
				},
			);
		}
		return actions;
	}

	const menuActions = $derived(menu ? actionsFor(menu.path) : []);

	function openTabMenu(path: string, clientX: number, clientY: number): void {
		const width = 216;
		const height = 360;
		const x = Math.max(8, Math.min(clientX, window.innerWidth - width - 8));
		const y = Math.max(8, Math.min(clientY, window.innerHeight - height - 8));
		menu = { path, x, y };
	}

	function openMoreMenu(event: MouseEvent): void {
		const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
		const targetPath =
			tabState.tabs.find((tab) => tab.path === pathname)?.path ??
			tabState.tabs[0]?.path ??
			pathname;
		if (!targetPath) return;
		const width = 216;
		openTabMenu(targetPath, rect.right - width, rect.bottom + 4);
	}

	function handleMenuKeydown(event: KeyboardEvent): void {
		if (!menu || !menuEl) return;
		if (event.key === 'Escape') {
			event.preventDefault();
			menu = null;
			return;
		}
		if (event.key === 'Tab') {
			menu = null;
			return;
		}
		if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
		event.preventDefault();
		const items = Array.from(
			menuEl.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])'),
		);
		if (items.length === 0) return;
		const currentIndex = items.indexOf(document.activeElement as HTMLButtonElement);
		let nextIndex = 0;
		if (event.key === 'ArrowDown') nextIndex = currentIndex >= items.length - 1 ? 0 : currentIndex + 1;
		else if (event.key === 'ArrowUp') nextIndex = currentIndex <= 0 ? items.length - 1 : currentIndex - 1;
		else if (event.key === 'End') nextIndex = items.length - 1;
		items[nextIndex]?.focus();
	}

	$effect(() => {
		if (!menu) return;
		queueMicrotask(() => {
			if (!menu || !menuEl) return;
			const first = menuEl.querySelector<HTMLButtonElement>(
				'[role="menuitem"]:not([disabled])',
			);
			first?.focus();
		});
	});

	$effect(() => {
		if (!preferences.tabbarPersist) clearPersistedTabs();
	});

	onMount(() => {
		restoreTabs();
		const handleFullscreenChange = () => {
			isFullscreen = !!document.fullscreenElement;
		};
		document.addEventListener('fullscreenchange', handleFullscreenChange);
		handleFullscreenChange();
		return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
	});

	function tabClass(tab: TabItem, index: number): string {
		const active = tabState.active === tab.path;
		const style = preferences.tabbarStyle;
		const drag = dragOverIndex === index ? ' ring-2 ring-primary/60' : '';
		if (style === 'card') {
			return `flex shrink-0 items-center overflow-hidden rounded-md border transition-colors duration-150 ease-out focus-within:ring-2 focus-within:ring-ring ${
				active
					? 'border-primary/30 bg-primary/10 text-gowind-primary'
					: 'border-border bg-card text-gowind-secondary hover:bg-muted hover:text-foreground'
			}${drag}`;
		}
		if (style === 'brisk') {
			return `flex shrink-0 items-center rounded-t-md border-b-2 transition-colors duration-150 ease-out focus-within:ring-2 focus-within:ring-ring ${
				active
					? 'border-primary bg-primary/5 text-gowind-primary'
					: 'border-transparent text-gowind-secondary hover:bg-muted/60 hover:text-foreground'
			}${drag}`;
		}
		if (style === 'plain') {
			return `flex shrink-0 items-center border-b-2 transition-colors duration-150 ease-out focus-within:ring-2 focus-within:ring-ring ${
				active
					? 'border-primary text-gowind-primary'
					: 'border-transparent text-gowind-secondary hover:text-foreground'
			}${drag}`;
		}
		return `flex shrink-0 items-center overflow-hidden rounded-t-lg transition-colors duration-150 ease-out focus-within:ring-2 focus-within:ring-ring ${
			active
				? 'bg-primary/10 text-gowind-primary'
				: 'text-gowind-secondary hover:bg-muted hover:text-foreground'
		}${drag}`;
	}

	const outerAlign = $derived(
		preferences.tabbarStyle === 'chrome' ? 'items-end pb-0' : 'items-center',
	);
</script>

<div
	class="flex shrink-0 border-b border-sidebar-border bg-background px-2 {outerAlign} lg:h-[var(--layout-tabs-height)]"
>
	<nav
		class="flex min-h-11 min-w-0 flex-1 items-center gap-1 overflow-x-auto overscroll-x-contain lg:h-full lg:min-h-0"
		aria-label={t('layout.pageTabs')}
	>
		{#each tabState.tabs as tab, index (tab.path)}
			<!-- svelte-ignore a11y_no_static_element_interactions: tab wrapper hosts drag and context menu handlers around the native tab link -->
			<div
				class="{tabClass(tab, index)} {preferences.tabbarDraggable ? 'cursor-grab active:cursor-grabbing' : ''}"
				draggable={preferences.tabbarDraggable}
				oncontextmenu={(event) => {
					event.preventDefault();
					openTabMenu(tab.path, event.clientX, event.clientY);
				}}
				ondragstart={(event) => {
					if (!preferences.tabbarDraggable) {
						event.preventDefault();
						return;
					}
					dragIndex = index;
					if (event.dataTransfer) {
						event.dataTransfer.effectAllowed = 'move';
						event.dataTransfer.setData('text/plain', String(index));
					}
				}}
				ondragover={(event) => {
					if (dragIndex === null) return;
					event.preventDefault();
					dragOverIndex = index;
				}}
				ondrop={(event) => {
					event.preventDefault();
					if (dragIndex !== null && dragIndex !== index) reorderTabs(dragIndex, index);
					dragIndex = null;
					dragOverIndex = null;
				}}
				ondragend={() => {
					dragIndex = null;
					dragOverIndex = null;
				}}
			>
				<a
					href={tab.path}
					aria-current={tabState.active === tab.path ? 'page' : undefined}
					class="flex min-h-9 max-w-[180px] items-center gap-1.5 px-2.5 text-xs font-medium focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:min-h-7"
					title={titleOf(tab.title, tab.path)}
					onclick={(event) => {
						event.preventDefault();
						activate(tab.path);
					}}
					onkeydown={(event) => {
						if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
							event.preventDefault();
							const rect = event.currentTarget.getBoundingClientRect();
							openTabMenu(tab.path, rect.left, rect.bottom + 4);
						}
					}}
				>
					{#if preferences.tabbarShowIcon && tab.icon}
						<AppIcon name={tab.icon} size={14} class="shrink-0" />
					{/if}
					{#if tab.pinned}
						<AppIcon name="pin" size={11} class="shrink-0" />
					{/if}
					<span class="truncate">{titleOf(tab.title, tab.path)}</span>
				</a>
				{#if !tab.affix}
					<button
						type="button"
						class="flex size-11 shrink-0 items-center justify-center rounded-md text-current opacity-60 transition-[opacity,background-color] duration-150 ease-out hover:bg-background/70 hover:opacity-100 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:size-6"
						aria-label={`${t('actions.close', undefined, { ns: 'common' })}: ${titleOf(tab.title, tab.path)}`}
						title={`${t('actions.close', undefined, { ns: 'common' })}: ${titleOf(tab.title, tab.path)}`}
						onclick={(event) => handleTabClose(tab.path, event)}
					>
						<AppIcon name="x" size={12} />
					</button>
				{/if}
			</div>
		{/each}
	</nav>

	<div class="flex shrink-0 items-center gap-0.5 pl-1.5">
		{#if preferences.tabbarShowMore}
			<button
				type="button"
				class="flex size-11 items-center justify-center rounded-md text-gowind-secondary transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:size-7"
				aria-label={tl('more')}
				title={tl('more')}
				aria-haspopup="menu"
				aria-expanded={!!menu}
				onclick={openMoreMenu}
			>
				<AppIcon name="chevron-down" size={15} />
			</button>
		{/if}
		{#if preferences.tabbarShowMaximize && preferences.widgetFullscreen}
			<button
				type="button"
				class="flex size-11 items-center justify-center rounded-md text-gowind-secondary transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:size-7"
				aria-label={isFullscreen ? tl('exitMaximize') : tl('maximize')}
				title={isFullscreen ? tl('exitMaximize') : tl('maximize')}
				onclick={toggleFullscreen}
			>
				<AppIcon name={isFullscreen ? 'minimize-2' : 'maximize-2'} size={14} />
			</button>
		{/if}
	</div>
</div>

{#if menu}
	<button
		type="button"
		tabindex="-1"
		class="fixed inset-0 z-[55] cursor-default"
		aria-hidden="true"
		onclick={() => (menu = null)}
		oncontextmenu={(event) => {
			event.preventDefault();
			menu = null;
		}}
	></button>
	<div
		bind:this={menuEl}
		role="menu"
		tabindex="-1"
		aria-label={tl('more')}
		class="fixed z-[60] w-52 rounded-lg border border-border bg-popover p-1 text-sm text-popover-foreground shadow-lg"
		style="left: {menu.x}px; top: {menu.y}px;"
		onkeydown={handleMenuKeydown}
	>
		{#each menuActions as action (action.key)}
			{#if action.separatorBefore}
				<div role="separator" class="my-1 h-px bg-border"></div>
			{/if}
			<button
				type="button"
				role="menuitem"
				disabled={action.disabled}
				class="flex min-h-9 w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors duration-150 ease-out hover:bg-muted focus-visible:bg-muted focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-45 lg:min-h-8"
				onclick={() => {
					const next = action;
					menu = null;
					next.onSelect();
				}}
			>
				<AppIcon name={action.icon} size={14} class="shrink-0 text-gowind-secondary" />
				<span class="min-w-0 flex-1 truncate">{action.label}</span>
			</button>
		{/each}
	</div>
{/if}

<svelte:window
	onkeydown={(event) => {
		if (event.key === 'Escape' && menu) {
			menu = null;
		}
	}}
	onresize={() => (menu = null)}
/>

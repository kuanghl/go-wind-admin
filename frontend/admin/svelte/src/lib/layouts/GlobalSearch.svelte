<script lang="ts">
	import { onDestroy } from 'svelte';
	import { browser } from '$app/env';
	import { goto } from '$app/navigation';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import { t } from '#lib/core/i18n.svelte.js';
	import { env } from '#lib/core/env.js';
	import type { MenuNode } from '#lib/router/access.js';
	import { apiClient } from '#api/client.js';

	interface SearchEntry {
		title: string;
		path: string;
		icon?: string;
	}

	let {
		open = $bindable(false),
		menus,
	}: {
		open?: boolean;
		menus: MenuNode[];
	} = $props();

	const ts = (key: string) => t(`search.${key}`, undefined, { ns: 'common' });
	const HISTORY_KEY = `${env.namespace}:menu-search-history`;
	const HISTORY_MAX = 5;

	let query = $state('');
	let activeIndex = $state(-1);
	let semanticResults = $state<SearchEntry[]>([]);
	let semanticLoading = $state(false);
	let history = $state<SearchEntry[]>([]);
	let inputEl = $state<HTMLInputElement | null>(null);
	let wasOpen = false;
	let semanticTimer: ReturnType<typeof setTimeout> | null = null;

	function collectLeaves(nodes: MenuNode[], out: SearchEntry[] = []): SearchEntry[] {
		for (const node of nodes) {
			if (node.children?.length) {
				collectLeaves(node.children, out);
				continue;
			}
			if (!node.fullPath) continue;
			out.push({
				title: node.title ? t(node.title) : node.fullPath,
				path: node.fullPath,
				icon: node.icon,
			});
		}
		return out;
	}

	const searchableMenus = $derived(collectLeaves(menus));

	const localResults = $derived.by((): SearchEntry[] => {
		const keyword = query.trim().toLowerCase();
		if (!keyword) return [];
		return searchableMenus.filter(
			(item) =>
				item.title.toLowerCase().includes(keyword) || item.path.toLowerCase().includes(keyword),
		);
	});

	const combinedResults = $derived<SearchEntry[]>(
		query.trim() ? [...localResults, ...semanticResults] : history,
	);

	function loadHistory(): void {
		if (!browser) return;
		try {
			const raw = localStorage.getItem(HISTORY_KEY);
			if (!raw) {
				history = [];
				return;
			}
			const parsed = JSON.parse(raw) as unknown;
			if (!Array.isArray(parsed)) {
				history = [];
				return;
			}
			const items: SearchEntry[] = [];
			for (const rawItem of parsed) {
				if (!rawItem || typeof rawItem !== 'object') continue;
				const item = rawItem as Record<string, unknown>;
				if (typeof item.path !== 'string' || !item.path) continue;
				items.push({
					title: typeof item.title === 'string' && item.title ? item.title : item.path,
					path: item.path,
					icon: typeof item.icon === 'string' ? item.icon : undefined,
				});
				if (items.length >= HISTORY_MAX) break;
			}
			history = items;
		} catch (error) {
			console.warn('[GlobalSearch] load history failed:', error);
			history = [];
		}
	}

	function saveHistory(next: SearchEntry[]): void {
		history = next;
		if (!browser) return;
		try {
			localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
		} catch (error) {
			console.warn('[GlobalSearch] save history failed:', error);
		}
	}

	function resetSearch(): void {
		query = '';
		activeIndex = -1;
		semanticResults = [];
		semanticLoading = false;
		if (semanticTimer) {
			clearTimeout(semanticTimer);
			semanticTimer = null;
		}
	}

	$effect(() => {
		const isOpen = open;
		if (isOpen && !wasOpen) {
			wasOpen = true;
			resetSearch();
			loadHistory();
			queueMicrotask(() => inputEl?.focus());
		} else if (!isOpen) {
			wasOpen = false;
			resetSearch();
		}
	});

	onDestroy(() => {
		if (semanticTimer) clearTimeout(semanticTimer);
	});

	function runSemanticSearch(value: string): void {
		if (semanticTimer) clearTimeout(semanticTimer);
		if (!value.trim()) {
			semanticResults = [];
			semanticLoading = false;
			return;
		}
		const current = value.trim();
		semanticTimer = setTimeout(async () => {
			semanticLoading = true;
			try {
				const resp = await apiClient.aiContentService.SemanticSearch({
					query: current,
					limit: 8,
				});
				if (query.trim() !== current) return;
				semanticResults = (resp.items ?? [])
					.filter((item) => !!item?.route)
					.map((item) => {
						const route = item.route ?? '';
						const matched = searchableMenus.find((menu) => menu.path === route);
						return {
							title: item.title || matched?.title || route,
							path: route,
							icon: matched?.icon,
						};
					});
			} catch (error) {
				console.warn('[GlobalSearch] semantic search failed:', error);
				if (query.trim() === current) semanticResults = [];
			} finally {
				if (query.trim() === current) semanticLoading = false;
			}
		}, 450);
	}

	function handleInput(value: string): void {
		query = value;
		activeIndex = -1;
		semanticLoading = false;
		runSemanticSearch(value);
	}

	function selectEntry(entry: SearchEntry | undefined): void {
		if (!entry?.path) return;
		const matched = searchableMenus.find((item) => item.path === entry.path);
		const next: SearchEntry = {
			title: entry.title || matched?.title || entry.path,
			path: entry.path,
			icon: entry.icon || matched?.icon,
		};
		saveHistory([next, ...history.filter((item) => item.path !== next.path)].slice(0, HISTORY_MAX));
		open = false;
		void goto(entry.path);
	}

	function removeHistory(index: number, event: MouseEvent): void {
		event.stopPropagation();
		const next = [...history];
		next.splice(index, 1);
		saveHistory(next);
	}

	function handleKeydown(event: KeyboardEvent): void {
		if (event.isComposing) return;
		const list = combinedResults;
		if (event.key === 'ArrowDown') {
			event.preventDefault();
			if (list.length > 0) {
				activeIndex = activeIndex >= list.length - 1 ? 0 : activeIndex + 1;
			}
		} else if (event.key === 'ArrowUp') {
			event.preventDefault();
			if (list.length > 0) {
				activeIndex = activeIndex <= 0 ? list.length - 1 : activeIndex - 1;
			}
		} else if (event.key === 'Enter') {
			event.preventDefault();
			selectEntry(list[activeIndex >= 0 ? activeIndex : 0]);
		} else if (event.key === 'Escape') {
			event.preventDefault();
			open = false;
		}
	}

	function rowClass(index: number): string {
		return `flex w-full min-h-11 items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none ${
			activeIndex === index
				? 'bg-primary/10 text-gowind-primary'
				: 'text-gowind-regular hover:bg-muted'
		}`;
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content
		showCloseButton={false}
		class="top-[16%] max-w-[min(600px,calc(100vw-24px))] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-[600px]"
	>
		<Dialog.Title class="sr-only">{ts('title')}</Dialog.Title>
		<Dialog.Description class="sr-only">{ts('placeholder')}</Dialog.Description>
		<div class="flex items-center gap-2.5 border-b border-border px-4 py-3">
			<AppIcon name="search" size={16} class="shrink-0 text-gowind-secondary" />
			<input
				bind:this={inputEl}
				type="text"
				role="combobox"
				aria-expanded="true"
				aria-controls="global-search-results"
				aria-autocomplete="list"
				aria-label={ts('title')}
				placeholder={ts('placeholder')}
				autocomplete="off"
				class="min-w-0 flex-1 bg-transparent text-[15px] text-foreground outline-none placeholder:text-gowind-secondary"
				value={query}
				oninput={(event) => handleInput(event.currentTarget.value)}
				onkeydown={handleKeydown}
			/>
			{#if query}
				<button
					type="button"
					class="flex size-8 shrink-0 items-center justify-center rounded-md text-gowind-secondary transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
					aria-label={ts('clear')}
					title={ts('clear')}
					onclick={() => {
						handleInput('');
						inputEl?.focus();
					}}
				>
					<AppIcon name="x" size={14} />
				</button>
			{/if}
		</div>

		<div id="global-search-results" class="max-h-[min(460px,55vh)] overflow-y-auto p-2">
			{#if !query.trim() && history.length === 0}
				<div class="px-4 py-6 text-center text-sm text-gowind-secondary">{ts('noHistory')}</div>
			{/if}

			{#if !query.trim() && history.length > 0}
				<div class="px-2.5 pb-1.5 pt-1 text-xs text-gowind-secondary">{ts('recent')}</div>
				{#each history as item, index (item.path)}
					<div class="flex items-center gap-1">
						<button
							type="button"
							class={rowClass(index)}
							onmouseenter={() => (activeIndex = index)}
							onclick={() => selectEntry(item)}
						>
							<AppIcon name={item.icon || 'file'} size={15} class="shrink-0 text-gowind-secondary" />
							<span class="min-w-0 flex-1 truncate">{item.title}</span>
							<span class="hidden max-w-[45%] shrink-0 truncate text-xs text-gowind-secondary sm:inline">
								{item.path}
							</span>
						</button>
						<button
							type="button"
							class="flex size-8 shrink-0 items-center justify-center rounded-md text-gowind-secondary transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
							aria-label={`${ts('removeHistory')}: ${item.title}`}
							title={ts('removeHistory')}
							onclick={(event) => removeHistory(index, event)}
						>
							<AppIcon name="x" size={13} />
						</button>
					</div>
				{/each}
			{/if}

			{#if query.trim() && localResults.length > 0}
				{#each localResults as item, index (item.path)}
					<button
						type="button"
						class={rowClass(index)}
						onmouseenter={() => (activeIndex = index)}
						onclick={() => selectEntry(item)}
					>
						<AppIcon name={item.icon || 'file'} size={15} class="shrink-0 text-gowind-secondary" />
						<span class="min-w-0 flex-1 truncate">{item.title}</span>
						<span class="hidden max-w-[45%] shrink-0 truncate text-xs text-gowind-secondary sm:inline">
							{item.path}
						</span>
					</button>
				{/each}
			{/if}

			{#if query.trim() && (semanticLoading || semanticResults.length > 0)}
				<div class="mt-1.5 border-t border-border px-2.5 pb-1.5 pt-2 text-xs text-gowind-secondary">
					{ts('semanticTitle')}
				</div>
				{#if semanticLoading}
					<div class="flex items-center justify-center gap-2 px-4 py-3 text-sm text-gowind-secondary" role="status">
						<AppIcon name="loader-circle" size={15} class="animate-spin motion-reduce:animate-none" />
						{ts('searching')}
					</div>
				{:else}
					{#each semanticResults as item, index (item.path + '-' + index)}
						<button
							type="button"
							class={rowClass(localResults.length + index)}
							onmouseenter={() => (activeIndex = localResults.length + index)}
							onclick={() => selectEntry(item)}
						>
							<AppIcon name={item.icon || 'search'} size={15} class="shrink-0 text-gowind-secondary" />
							<span class="min-w-0 flex-1 truncate">{item.title}</span>
							<span class="hidden max-w-[45%] shrink-0 truncate text-xs text-gowind-secondary sm:inline">
								{item.path}
							</span>
						</button>
					{/each}
				{/if}
			{/if}

			{#if query.trim() && !semanticLoading && combinedResults.length === 0}
				<div class="px-4 py-6 text-center text-sm text-gowind-secondary">{ts('noResults')}</div>
			{/if}
		</div>

		<div class="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border px-4 py-2 text-xs text-gowind-secondary">
			<span class="inline-flex items-center gap-1.5">
				<kbd class="rounded border border-border bg-background px-1.5 py-0.5 text-[11px]">↵</kbd>
				{ts('select')}
			</span>
			<span class="inline-flex items-center gap-1.5">
				<kbd class="rounded border border-border bg-background px-1.5 py-0.5 text-[11px]">↑</kbd>
				<kbd class="rounded border border-border bg-background px-1.5 py-0.5 text-[11px]">↓</kbd>
				{ts('switch')}
			</span>
			<span class="inline-flex items-center gap-1.5">
				<kbd class="rounded border border-border bg-background px-1.5 py-0.5 text-[11px]">ESC</kbd>
				{ts('close')}
			</span>
		</div>
	</Dialog.Content>
</Dialog.Root>

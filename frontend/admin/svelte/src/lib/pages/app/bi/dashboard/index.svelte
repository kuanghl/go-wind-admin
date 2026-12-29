<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { toast } from 'svelte-sonner';
	import { PaginationQuery } from '@go-wind/admin-core';
	import { layoutCharts, type BiDashboardSchema } from '@go-wind/bi-core';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import VueIsland from '#lib/components/island/VueIsland.svelte';
	import { loadBiDashboard } from '#lib/components/island/designer-loaders.js';
	import { apiClient } from '#api/client.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { biDraftStorageKey } from '#lib/utils/bi-draft.js';

	interface DashboardRow {
		id?: string;
		name?: string;
		code?: string;
		kind?: string;
		payload?: string;
		isEnabled?: boolean;
		sortOrder?: number;
	}

	const DRAFT_SENTINEL = 'draft';
	const PICKER_PAGE_SIZE = 200;
	const tc = (key: string) => t(key, undefined, { ns: 'common' });
	const tk = (key: string) => t(`pages.biDashboard.${key}`);

	let rows = $state<DashboardRow[]>([]);
	let selectedId = $state('');
	let schema = $state<Partial<BiDashboardSchema>>({});
	let schemaKey = $state(0);
	let loading = $state(true);
	let schemaLoading = $state(false);
	let error = $state<unknown>(null);
	let rootEl = $state<HTMLElement | null>(null);
	let bodyEl = $state<HTMLElement | null>(null);
	let designWidth = $state(1920);
	let isFullscreen = $state(false);

	const realId = $derived(selectedId && selectedId !== DRAFT_SENTINEL ? selectedId : undefined);
	const pickerGroups = $derived.by(() => {
		const groups: Array<{ label: string; options: Array<{ label: string; value: string }> }> = [];
		for (const meta of [
			{ kind: 'DASHBOARD', label: tk('kindDashboard') },
			{ kind: 'SCREEN', label: tk('kindScreen') },
		]) {
			const list = rows.filter((row) => (row.kind ?? 'DASHBOARD') === meta.kind);
			if (list.length > 0) {
				groups.push({
					label: meta.label,
					options: list.map((row) => ({
						label: row.name || row.code || `#${row.id}`,
						value: String(row.id),
					})),
				});
			}
		}
		return groups;
	});

	async function loadDashboardOptions(): Promise<DashboardRow[]> {
		const query = new PaginationQuery({ paging: { page: 1, pageSize: PICKER_PAGE_SIZE } });
		const resp = await apiClient.biDashboardService.List(query.toRawParams() as never);
		const list = ((resp.items ?? []) as DashboardRow[])
			.filter((row) => row.isEnabled !== false && row.kind !== 'TEMPLATE')
			.sort(
				(a, b) =>
					(a.sortOrder ?? Number.MAX_SAFE_INTEGER) - (b.sortOrder ?? Number.MAX_SAFE_INTEGER) ||
					(a.name ?? '').localeCompare(b.name ?? ''),
			);
		rows = list;
		return list;
	}

	function loadSchemaFromDraft(): void {
		const saved = localStorage.getItem(biDraftStorageKey());
		if (saved) {
			try {
				schema = JSON.parse(saved) as BiDashboardSchema;
				schemaKey += 1;
				syncDesignWidth();
				return;
			} catch (parseError) {
				console.error('[BiDashboard] invalid local draft:', parseError);
			}
		}
		schema = {};
		schemaKey += 1;
		syncDesignWidth();
	}

	async function loadSchema(): Promise<void> {
		schemaLoading = true;
		try {
			const id = realId;
			if (id) {
				try {
					const row = (await apiClient.biDashboardService.Get({ id })) as DashboardRow;
					if (row.payload) {
						try {
							schema = JSON.parse(row.payload) as BiDashboardSchema;
						} catch (parseError) {
							console.error('[BiDashboard] invalid payload:', parseError);
							schema = {};
						}
						schemaKey += 1;
						syncDesignWidth();
						return;
					}
				} catch (loadError) {
					console.error('[BiDashboard] load dashboard failed, fallback to draft:', loadError);
					toast.error(getErrorMsg(loadError));
				}
			}
			if (!id) {
				try {
					const list = rows.length > 0 ? rows : await loadDashboardOptions();
					const first = list[0];
					if (first?.id !== undefined) {
						selectedId = String(first.id);
						void goto(`/bi/dashboard?id=${encodeURIComponent(selectedId)}`, { replace: true });
						return;
					}
				} catch (listError) {
					console.error('[BiDashboard] load dashboard list failed, fallback to draft:', listError);
				}
			}
			if (selectedId !== DRAFT_SENTINEL) selectedId = DRAFT_SENTINEL;
			loadSchemaFromDraft();
		} finally {
			schemaLoading = false;
		}
	}

	function selectTarget(value: string): void {
		selectedId = value;
		void goto(`/bi/dashboard?id=${encodeURIComponent(value)}`, { replace: true });
		void loadSchema();
	}

	function contentHeightOf(value: Partial<BiDashboardSchema>): number {
		try {
			return layoutCharts((value.charts ?? []) as never, value.grid as never, 1920).height;
		} catch (error) {
			console.warn('[BiDashboard] layoutCharts failed:', error);
			return 0;
		}
	}

	function syncDesignWidth(): void {
		const el = bodyEl;
		if (!el) return;
		const width = el.clientWidth;
		const height = el.clientHeight - 2;
		const contentHeight = contentHeightOf(schema);
		if (width <= 0 || height <= 0 || contentHeight <= 0) return;
		designWidth = Math.min(3840, Math.max(960, Math.round((contentHeight * width) / height)));
	}

	async function toggleFullscreen(): Promise<void> {
		try {
			if (document.fullscreenElement) await document.exitFullscreen();
			else if (rootEl) await rootEl.requestFullscreen();
		} catch (error) {
			console.error('[BiDashboard] toggle fullscreen failed:', error);
		}
	}

	function onFullscreenChange(): void {
		isFullscreen = Boolean(document.fullscreenElement);
		window.setTimeout(syncDesignWidth, 50);
	}

	function refresh(): void {
		void loadSchema();
	}

	onMount(async () => {
		loading = true;
		error = null;
		try {
			const queryId = page.url.searchParams.get('id');
			const list = await loadDashboardOptions();
			if (queryId && queryId !== '0') {
				selectedId = queryId;
			} else {
				selectedId = list[0]?.id !== undefined ? String(list[0].id) : DRAFT_SENTINEL;
				if (selectedId !== DRAFT_SENTINEL) {
					void goto(`/bi/dashboard?id=${encodeURIComponent(selectedId)}`, { replace: true });
				}
			}
			await loadSchema();
		} catch (loadError) {
			error = loadError;
			console.error('[BiDashboard] load failed:', loadError);
		} finally {
			loading = false;
		}
		requestAnimationFrame(() => syncDesignWidth());
		window.addEventListener('resize', onWindowResize);
		document.addEventListener('fullscreenchange', onFullscreenChange);
	});

	function onWindowResize(): void {
		requestAnimationFrame(() => syncDesignWidth());
	}

	onDestroy(() => {
		window.removeEventListener('resize', onWindowResize);
		document.removeEventListener('fullscreenchange', onFullscreenChange);
	});
</script>

<div
	bind:this={rootEl}
	class="flex h-[calc(100vh-var(--layout-topbar-height)-var(--layout-tabs-height)-32px)] flex-col gap-3 fullscreen:h-screen fullscreen:bg-background fullscreen:p-4"
>
	<div class="flex flex-wrap items-center gap-2">
		<div class="text-sm font-semibold text-gowind-primary">{tk('dashboardTitle')}</div>
		<select
			class="h-8 min-w-[200px] rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
			value={selectedId}
			onchange={(event) => selectTarget((event.currentTarget as HTMLSelectElement).value)}
		>
			{#if selectedId === ''}
				<option value="">{tk('selectDashboard')}</option>
			{/if}
			{#each pickerGroups as group (group.label)}
				<optgroup label={group.label}>
					{#each group.options as option (option.value)}
						<option value={option.value}>{option.label}</option>
					{/each}
				</optgroup>
			{/each}
			{#if realId && !rows.some((row) => String(row.id) === realId)}
				<option value={realId}>{`#${realId}`}</option>
			{/if}
			<option value={DRAFT_SENTINEL}>{tk('localDraft')}</option>
		</select>
		<div class="flex-1"></div>
		{#if realId}
			<Button variant="outline" size="sm" onclick={() => goto(`/bi/designer?id=${realId}`)}>
				{tk('openDesigner')}
			</Button>
		{/if}
		<Button
			variant="outline"
			size="sm"
			onclick={toggleFullscreen}
			title={isFullscreen ? tc('actions.exitFullscreen') : tc('actions.fullscreen')}
		>
			<AppIcon name={isFullscreen ? 'minimize-2' : 'maximize-2'} size={14} />
		</Button>
		<Button variant="outline" size="sm" onclick={refresh} disabled={loading || schemaLoading}>
			{tc('actions.refresh')}
		</Button>
	</div>

	{#if loading}
		<div class="flex flex-1 items-center justify-center rounded-xl border bg-card text-sm text-gowind-secondary shadow-card">
			{tc('crud.loading')}
		</div>
	{:else if error}
		<div class="flex flex-1 items-center justify-center rounded-xl border bg-card p-8 text-center text-sm text-destructive shadow-card">
			{getErrorMsg(error)}
		</div>
	{:else}
		<div bind:this={bodyEl} class="relative min-h-0 flex-1 overflow-auto rounded-xl">
			{#if schemaLoading}
				<div class="absolute inset-0 z-10 flex items-center justify-center bg-card/60 text-sm text-gowind-secondary">
					{tc('crud.loading')}
				</div>
			{/if}
			{#key `${selectedId}:${schemaKey}`}
				<VueIsland
					loader={loadBiDashboard}
					props={{ schema, view: { designWidth, fit: 'width' } }}
					class="h-full min-h-[480px] w-full"
				/>
			{/key}
		</div>
	{/if}
</div>

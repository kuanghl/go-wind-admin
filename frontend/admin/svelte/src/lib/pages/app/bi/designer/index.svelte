<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { toast } from 'svelte-sonner';
	import { makeUpdateMask, PaginationQuery } from '@go-wind/admin-core';
	import type { BiDashboardSchema } from '@go-wind/bi-core';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import VueIsland from '#lib/components/island/VueIsland.svelte';
	import { loadBiDesigner } from '#lib/components/island/designer-loaders.js';
	import { apiClient } from '#api/client.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { biDraftStorageKey } from '#lib/utils/bi-draft.js';
	import { captureBiThumbnail, uploadBiThumbnail } from '#lib/utils/bi-thumbnail.js';

	interface DashboardRow {
		id?: string;
		name?: string;
		code?: string;
		payload?: string;
		isEnabled?: boolean;
		version?: number;
	}
	type PendingSave = { mode: 'draft' | 'server'; id?: string; schema: BiDashboardSchema; payloadStr: string };

	const SAVE_DEBOUNCE_MS = 1200;
	const DRAFT_SENTINEL = 'draft';
	const tc = (key: string) => t(key, undefined, { ns: 'common' });
	const tk = (key: string) => t(`pages.biDashboard.${key}`);

	let rows = $state<DashboardRow[]>([]);
	let selectedId = $state(DRAFT_SENTINEL);
	let ready = $state(false);
	let detail = $state<DashboardRow | null>(null);
	let initialSchema = $state<Partial<BiDashboardSchema> | undefined>(undefined);
	let canvasKey = $state(0);
	let islandApi = $state<{ getInstance: () => unknown } | null>(null);
	let versionRef = $state(1);
	let baselinePayload = $state<string | null>(null);
	let saveStatus = $state<'idle' | 'saving' | 'saved' | 'conflict'>('idle');
	let thumbBusy = $state(false);
	let rootEl = $state<HTMLElement | null>(null);
	let isFullscreen = $state(false);

	let pendingSave: PendingSave | null = null;
	let saveTimer: ReturnType<typeof setTimeout> | null = null;
	let conflictToasted = false;
	let loadToken = 0;

	const realId = $derived(selectedId && selectedId !== DRAFT_SENTINEL ? selectedId : undefined);
	const targetLabel = $derived(
		realId ? detail?.name || `#${realId}` : tk('localDraft'),
	);
	const statusText = $derived.by(() => {
		switch (saveStatus) {
			case 'saving':
				return tk('statusSaving');
			case 'saved':
				return tk('statusSaved');
			case 'conflict':
				return tk('statusConflict');
			default:
				return '';
		}
	});
	const selectOptions = $derived.by(() => {
		const options = rows.map((row) => ({
			value: String(row.id ?? ''),
			label: row.name || row.code || `#${row.id}`,
		}));
		if (selectedId !== DRAFT_SENTINEL && !options.some((item) => item.value === selectedId)) {
			options.unshift({ value: selectedId, label: `#${selectedId}` });
		}
		return options;
	});

	async function loadList(): Promise<void> {
		try {
			const query = new PaginationQuery({ paging: { page: 1, pageSize: 200 } });
			const resp = await apiClient.biDashboardService.List(query.toRawParams() as never);
			rows = ((resp.items ?? []) as DashboardRow[]).filter(
				(row) => row.isEnabled !== false && (row as { kind?: string }).kind !== 'TEMPLATE',
			);
		} catch (error) {
			console.error('[BiDesigner] load list failed:', error);
			toast.error(getErrorMsg(error));
		}
	}

	function loadDraft(): void {
		const saved = localStorage.getItem(biDraftStorageKey());
		if (saved) {
			try {
				initialSchema = JSON.parse(saved) as BiDashboardSchema;
				return;
			} catch (error) {
				console.error('[BiDesigner] invalid local draft:', error);
			}
		}
		initialSchema = undefined;
	}

	async function loadSchema(): Promise<void> {
		const token = ++loadToken;
		flushPendingSave();
		ready = false;
		detail = null;
		initialSchema = undefined;
		baselinePayload = null;
		versionRef = 1;
		conflictToasted = false;
		saveStatus = 'idle';
		islandApi = null;
		const id = realId;
		if (id) {
			try {
				const row = (await apiClient.biDashboardService.Get({ id })) as DashboardRow;
				if (token !== loadToken) return;
				detail = row;
				versionRef = row.version ?? 1;
				if (row.payload) {
					try {
						initialSchema = JSON.parse(row.payload) as BiDashboardSchema;
					} catch (parseError) {
						console.error('[BiDesigner] invalid payload:', parseError);
					}
				}
			} catch (error) {
				if (token !== loadToken) return;
				console.error('[BiDesigner] load dashboard failed, fallback to draft:', error);
				toast.error(tk('loadFailed'));
				selectedId = DRAFT_SENTINEL;
				loadDraft();
				ready = true;
				canvasKey += 1;
				return;
			}
			if (token !== loadToken) return;
			ready = true;
			canvasKey += 1;
			return;
		}
		loadDraft();
		ready = true;
		canvasKey += 1;
	}

	function selectTarget(value: string): void {
		selectedId = value;
		void goto(`/bi/designer?id=${encodeURIComponent(value)}`, { replace: true });
		void loadSchema();
	}

	function onSchemaChange(schema: BiDashboardSchema): void {
		const payloadStr = JSON.stringify(schema);
		if (realId) {
			if (baselinePayload === null) {
				baselinePayload = payloadStr;
				return;
			}
			if (payloadStr === baselinePayload) return;
			pendingSave = { mode: 'server', id: realId, schema, payloadStr };
		} else {
			pendingSave = { mode: 'draft', schema, payloadStr };
		}
		if (saveTimer) clearTimeout(saveTimer);
		saveTimer = setTimeout(firePendingSave, SAVE_DEBOUNCE_MS);
	}

	function firePendingSave(): void {
		if (saveTimer) {
			clearTimeout(saveTimer);
			saveTimer = null;
		}
		const pending = pendingSave;
		pendingSave = null;
		if (!pending) return;
		if (pending.mode === 'draft') {
			localStorage.setItem(biDraftStorageKey(), pending.payloadStr);
		} else if (pending.id) {
			void saveToServer(pending.id, pending.schema, pending.payloadStr);
		}
	}

	function flushPendingSave(): void {
		if (saveTimer) {
			clearTimeout(saveTimer);
			saveTimer = null;
		}
		if (pendingSave) firePendingSave();
	}

	async function saveToServer(id: string, schema: BiDashboardSchema, payloadStr: string): Promise<void> {
		saveStatus = 'saving';
		try {
			await apiClient.biDashboardService.Update({
				id,
				data: {
					version: versionRef,
					payload: payloadStr,
					chartCount: schema.charts?.length ?? 0,
					themeKey: schema.theme?.key ?? '',
				} as never,
				updateMask: makeUpdateMask(['payload', 'chartCount', 'themeKey', 'version']),
			} as never);
			versionRef += 1;
			baselinePayload = payloadStr;
			saveStatus = 'saved';
		} catch (error) {
			const raw = String(error instanceof Error ? error.message : '');
			if (raw.includes('modified by another session') || raw.includes('CONFLICT')) {
				saveStatus = 'conflict';
				if (!conflictToasted) {
					conflictToasted = true;
					toast.warning(tk('saveConflict'));
				}
				try {
					const row = (await apiClient.biDashboardService.Get({ id })) as DashboardRow;
					versionRef = row.version ?? versionRef;
					saveStatus = 'idle';
				} catch (refreshError) {
					console.error('[BiDesigner] refresh version after conflict failed:', refreshError);
				}
			} else {
				console.error('[BiDesigner] autosave failed:', error);
				toast.error(getErrorMsg(error));
				saveStatus = 'idle';
			}
		}
	}

	function handleManualSave(): void {
		if (!realId) {
			flushPendingSave();
			toast.success(tk('statusSaved'));
			return;
		}
		const schema = pendingSave?.schema ?? initialSchema;
		if (!schema) return;
		flushPendingSave();
		void saveToServer(realId, schema as BiDashboardSchema, JSON.stringify(schema));
	}

	async function captureThumbnailPath(): Promise<string | undefined> {
		try {
			const dataUrl = captureBiThumbnail(rootEl);
			if (!dataUrl) return undefined;
			return (await uploadBiThumbnail(dataUrl)) ?? undefined;
		} catch (error) {
			console.error('[BiDesigner] capture/upload thumbnail failed:', error);
			return undefined;
		}
	}

	async function updateThumbnail(): Promise<void> {
		if (!realId || thumbBusy) return;
		thumbBusy = true;
		try {
			const dataUrl = captureBiThumbnail(rootEl);
			if (!dataUrl) {
				toast.warning(tk('thumbnailEmpty'));
				return;
			}
			const storagePath = await uploadBiThumbnail(dataUrl);
			if (!storagePath) {
				toast.error(tk('thumbnailFailed'));
				return;
			}
			await apiClient.biDashboardService.Update({
				id: realId,
				data: { thumbnail: storagePath } as never,
				updateMask: makeUpdateMask(['thumbnail']),
			} as never);
			toast.success(tk('thumbnailUpdated'));
		} catch (error) {
			console.error('[BiDesigner] update thumbnail failed:', error);
			toast.error(getErrorMsg(error) || tk('thumbnailFailed'));
		} finally {
			thumbBusy = false;
		}
	}

	async function toggleFullscreen(): Promise<void> {
		try {
			if (document.fullscreenElement) await document.exitFullscreen();
			else if (rootEl) await rootEl.requestFullscreen();
		} catch (error) {
			console.error('[BiDesigner] toggle fullscreen failed:', error);
		}
	}

	function onPageHide(): void {
		if (pendingSave?.mode === 'draft') flushPendingSave();
	}

	function onFullscreenChange(): void {
		isFullscreen = Boolean(document.fullscreenElement);
	}

	onMount(() => {
		const queryId = page.url.searchParams.get('id');
		selectedId =
			queryId && queryId !== '0' && queryId !== DRAFT_SENTINEL ? queryId : DRAFT_SENTINEL;
		void loadList();
		void loadSchema();
		window.addEventListener('pagehide', onPageHide);
		document.addEventListener('fullscreenchange', onFullscreenChange);
	});

	onDestroy(() => {
		flushPendingSave();
		window.removeEventListener('pagehide', onPageHide);
		document.removeEventListener('fullscreenchange', onFullscreenChange);
	});
</script>

<div
	bind:this={rootEl}
	class="flex h-[calc(100vh-var(--layout-topbar-height)-var(--layout-tabs-height)-32px)] flex-col gap-3 fullscreen:h-screen fullscreen:bg-background fullscreen:p-4"
>
	<div class="flex flex-wrap items-center gap-2">
		<div class="text-sm font-semibold text-gowind-primary">{targetLabel}</div>
		{#if realId && statusText}
			<span
				class="text-xs {saveStatus === 'saved'
					? 'text-emerald-600 dark:text-emerald-400'
					: saveStatus === 'conflict'
						? 'text-destructive'
						: 'text-gowind-secondary'}"
			>
				{statusText}
			</span>
		{/if}
		<select
			class="h-8 min-w-[200px] rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
			value={selectedId}
			onchange={(event) => selectTarget((event.currentTarget as HTMLSelectElement).value)}
		>
			<option value={DRAFT_SENTINEL}>{tk('localDraft')}</option>
			{#each selectOptions as option (option.value)}
				<option value={option.value}>{option.label}</option>
			{/each}
		</select>
		<div class="flex-1"></div>
		{#if realId}
			<Button
				variant="outline"
				size="sm"
				title={tk('updateThumbnail')}
				onclick={updateThumbnail}
				disabled={thumbBusy}
			>
				<AppIcon name="download" size={14} />
				{tk('thumbnail')}
			</Button>
			<Button variant="outline" size="sm" onclick={() => goto(`/bi/dashboard?id=${realId}`)}>
				{tk('preview')}
			</Button>
		{/if}
		<Button variant="outline" size="sm" onclick={toggleFullscreen} title={isFullscreen ? tc('actions.exitFullscreen') : tc('actions.fullscreen')}>
			<AppIcon name={isFullscreen ? 'minimize-2' : 'maximize-2'} size={14} />
		</Button>
		<Button variant="outline" size="sm" onclick={handleManualSave} disabled={saveStatus === 'saving'}>
			{saveStatus === 'saving' ? tc('crud.loading') : tc('actions.save')}
		</Button>
	</div>

	{#if !ready}
		<div class="flex flex-1 items-center justify-center rounded-xl border bg-card text-sm text-gowind-secondary shadow-card">
			{tc('crud.loading')}
		</div>
	{:else}
		<div class="min-h-0 flex-1 overflow-hidden rounded-xl border bg-card shadow-card">
			{#key `${selectedId}:${canvasKey}`}
				<VueIsland
					loader={loadBiDesigner}
					props={{ initialSchema, demo: !initialSchema }}
					events={{
						change: (schema) => onSchemaChange(schema as BiDashboardSchema),
					}}
					onready={(api) => (islandApi = api)}
					class="h-full w-full"
				/>
			{/key}
		</div>
	{/if}
</div>

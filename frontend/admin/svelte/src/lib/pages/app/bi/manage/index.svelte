<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { toast } from 'svelte-sonner';
	import { makeUpdateMask, PaginationQuery } from '@go-wind/admin-core';
	import type { biservicev1_BiDashboardRevision } from '#api/generated/admin/service/v1/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import ListTable, { type TableColumn } from '#lib/components/crud/ListTable.svelte';
	import SearchForm from '#lib/components/crud/SearchForm.svelte';
	import DrawerForm, { type FormField } from '#lib/components/crud/DrawerForm.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import { apiClient } from '#api/client.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { tf } from '#lib/core/field-label.js';

	type Row = Record<string, unknown>;
	const tc = (key: string) => t(key, undefined, { ns: 'common' });
	const tk = (key: string) => t(`pages.biDashboard.${key}`);

	let searchValues = $state<Record<string, string>>({ name: '', code: '' });
	let rows = $state<Row[]>([]);
	let total = $state(0);
	let page = $state(1);
	let pageSize = $state(10);
	let loading = $state(false);
	let loadError = $state<string | null>(null);

	let drawerOpen = $state(false);
	let editing = $state<Row | null>(null);
	let saving = $state(false);

	let deleteOpen = $state(false);
	let deleteTarget = $state<Row | null>(null);
	let deleting = $state(false);

	let copyBusyId = $state<string | null>(null);

	let revisionsOpen = $state(false);
	let revisionsTarget = $state<Row | null>(null);
	let revisions = $state<biservicev1_BiDashboardRevision[]>([]);
	let revisionsLoading = $state(false);
	let revisionsError = $state<string | null>(null);
	let restoringId = $state<string | null>(null);

	const kindLabel = (kind: unknown) => {
		if (kind === 'SCREEN') return tk('kindScreen');
		if (kind === 'TEMPLATE') return tk('kindTemplate');
		return tk('kindDashboard');
	};

	const columns = $derived<TableColumn[]>([
		{ key: 'thumbnail', label: tk('thumbnail'), image: true, width: '96px' },
		{ key: 'name', label: tf('name') },
		{ key: 'code', label: tf('code') },
		{ key: 'kind', label: tk('kind'), formatter: (row) => kindLabel(row.kind) },
		{ key: 'chartCount', label: tk('chartCount'), align: 'right' },
		{ key: 'themeKey', label: tk('themeKey') },
		{
			key: 'isEnabled',
			label: tk('isEnabled'),
			formatter: (row) => (row.isEnabled ? tk('enabledTag') : tk('disabledTag')),
		},
		{
			key: 'isBuiltIn',
			label: tk('isBuiltIn'),
			formatter: (row) => (row.isBuiltIn ? tk('builtInTag') : tk('customTag')),
		},
		{ key: 'version', label: tk('version'), align: 'right' },
		{ key: 'updatedAt', label: tf('updatedAt') },
	]);

	const fields = $derived<FormField[]>([
		{ name: 'name', label: tf('name'), type: 'text', required: true },
		{ name: 'code', label: tf('code'), type: 'text', required: true },
		{
			name: 'kind',
			label: tk('kind'),
			type: 'select',
			options: ['DASHBOARD', 'SCREEN', 'TEMPLATE'].map((value) => ({
				label: kindLabel(value),
				value,
			})),
		},
		{ name: 'themeKey', label: tk('themeKey'), type: 'text' },
		{ name: 'sortOrder', label: tf('sortOrder'), type: 'number' },
		{ name: 'isEnabled', label: tk('isEnabled'), type: 'switch' },
		{ name: 'isPublic', label: tk('isPublic'), type: 'switch' },
		{ name: 'remark', label: tk('remark'), type: 'textarea' },
	]);

	const initial = $derived(
		editing
			? {
					name: editing.name ?? '',
					code: editing.code ?? '',
					kind: editing.kind ?? 'DASHBOARD',
					themeKey: editing.themeKey ?? '',
					sortOrder: editing.sortOrder ?? 100,
					isEnabled: editing.isEnabled ?? true,
					isPublic: editing.isPublic ?? false,
					remark: editing.remark ?? '',
				}
			: {
					kind: 'DASHBOARD',
					sortOrder: 100,
					isEnabled: true,
					isPublic: false,
				},
	);

	const revisionColumns: TableColumn[] = [
		{
			key: 'version',
			label: tk('revisionVersion'),
			formatter: (row) => `v${String(row.version ?? '?')}`,
		},
		{ key: 'name', label: tk('name') },
		{
			key: 'source',
			label: tk('revisionSource'),
			formatter: (row) =>
				row.source === 'RESTORE' ? tk('revisionSourceRestore') : tk('revisionSourceSave'),
		},
		{ key: 'createdAt', label: tf('createdAt') },
	];

	async function load(): Promise<void> {
		loading = true;
		loadError = null;
		try {
			const formValues: Record<string, string> = {};
			if (searchValues.name) formValues.name = searchValues.name;
			if (searchValues.code) formValues.code = searchValues.code;
			const query = new PaginationQuery({ paging: { page, pageSize }, formValues });
			const resp = await apiClient.biDashboardService.List(query.toRawParams() as never);
			rows = (resp.items ?? []) as Row[];
			total = Number(resp.total ?? 0);
		} catch (error) {
			console.error('[BiManage] list failed:', error);
			loadError = getErrorMsg(error);
			toast.error(loadError);
		} finally {
			loading = false;
		}
	}

	function openCreate(): void {
		editing = null;
		drawerOpen = true;
	}

	function openEdit(row: Row): void {
		editing = row;
		drawerOpen = true;
	}

	async function handleSubmit(values: Record<string, unknown>): Promise<void> {
		saving = true;
		try {
			const payload: Record<string, unknown> = {
				name: String(values.name ?? ''),
				code: String(values.code ?? ''),
				kind: values.kind || 'DASHBOARD',
				themeKey: String(values.themeKey ?? ''),
				sortOrder:
					values.sortOrder === '' || values.sortOrder === undefined
						? 100
						: Number(values.sortOrder),
				isEnabled: Boolean(values.isEnabled),
				isPublic: Boolean(values.isPublic),
				remark: String(values.remark ?? ''),
			};
			if (editing?.id) {
				payload.version = Number(editing.version ?? 1);
				await apiClient.biDashboardService.Update({
					id: String(editing.id),
					data: payload as never,
					updateMask: makeUpdateMask(Object.keys(payload)),
				} as never);
				toast.success(tk('updateSuccess'));
			} else {
				payload.isBuiltIn = false;
				payload.chartCount = 0;
				payload.payload = '';
				await apiClient.biDashboardService.Create({ data: payload as never });
				toast.success(tk('createSuccess'));
			}
			drawerOpen = false;
			await load();
		} catch (error) {
			console.error('[BiManage] save failed:', error);
			const message = getErrorMsg(error);
			toast.error(
				String(error instanceof Error ? error.message : '').includes(
					'modified by another session',
				) ||
					String(error instanceof Error ? error.message : '').includes('CONFLICT')
					? tk('saveConflict')
					: message,
			);
		} finally {
			saving = false;
		}
	}

	async function handleCopy(row: Row): Promise<void> {
		if (!row.id || copyBusyId) return;
		copyBusyId = String(row.id);
		try {
			await apiClient.biDashboardService.Copy({ id: String(row.id) });
			toast.success(tk('copySuccess'));
			await load();
		} catch (error) {
			console.error('[BiManage] copy failed:', error);
			toast.error(getErrorMsg(error) || tk('copyFailed'));
		} finally {
			copyBusyId = null;
		}
	}

	async function confirmDelete(): Promise<void> {
		if (!deleteTarget?.id) return;
		deleting = true;
		try {
			await apiClient.biDashboardService.Delete({ id: String(deleteTarget.id) });
			toast.success(tk('deleteSuccess'));
			deleteOpen = false;
			deleteTarget = null;
			await load();
		} catch (error) {
			console.error('[BiManage] delete failed:', error);
			toast.error(getErrorMsg(error) || tk('deleteFailed'));
		} finally {
			deleting = false;
		}
	}

	async function loadRevisions(dashboardId: string): Promise<void> {
		revisionsLoading = true;
		try {
			revisionsError = null;
			const resp = await apiClient.biDashboardService.ListRevisions({
				dashboardId,
				page: { page: 1, pageSize: 50 },
			} as never);
			revisions = (resp.items ?? []) as biservicev1_BiDashboardRevision[];
		} catch (error) {
			console.error('[BiManage] list revisions failed:', error);
			revisionsError = getErrorMsg(error);
			toast.error(revisionsError);
		} finally {
			revisionsLoading = false;
		}
	}

	function openRevisions(row: Row): void {
		revisionsTarget = row;
		revisions = [];
		revisionsOpen = true;
		if (row.id) void loadRevisions(String(row.id));
	}

	async function restoreRevision(rev: biservicev1_BiDashboardRevision): Promise<void> {
		if (!rev.id || restoringId) return;
		restoringId = String(rev.id);
		try {
			await apiClient.biDashboardService.RestoreRevision({ id: String(rev.id) });
			toast.success(tk('revisionRestoreSuccess'));
			if (revisionsTarget?.id) await loadRevisions(String(revisionsTarget.id));
			await load();
		} catch (error) {
			console.error('[BiManage] restore revision failed:', error);
			toast.error(getErrorMsg(error) || tk('revisionRestoreFailed'));
		} finally {
			restoringId = null;
		}
	}

	onMount(() => {
		void load();
	});
</script>

{#snippet revisionActions(row: Row)}
	<Button
		size="sm"
		variant="outline"
		disabled={restoringId !== null}
		onclick={() =>
			restoreRevision({
				id: String(row.id ?? ''),
				dashboardId: String(row.dashboardId ?? ''),
				version: Number(row.version ?? 0),
			} as biservicev1_BiDashboardRevision)}
	>
		{tk('revisionRestore')}
	</Button>
{/snippet}

<div class="flex flex-col gap-4">
	<div class="rounded-xl border bg-card p-5 shadow-card">
		<SearchForm
			fields={[
				{ name: 'name', label: tk('name') },
				{ name: 'code', label: tk('code') },
			]}
			bind:values={searchValues}
			{loading}
			onSearch={() => {
				page = 1;
				void load();
			}}
			onReset={() => {
				searchValues = { name: '', code: '' };
				page = 1;
				void load();
			}}
		/>
	</div>

	<div class="flex items-center justify-between gap-2">
		<h1 class="text-lg font-semibold tracking-tight text-gowind-primary">{t('routes.bi.manage')}</h1>
		<Button onclick={openCreate} disabled={loading}>
			<AppIcon name="plus" size={15} />
			{tc('actions.create')}
		</Button>
	</div>

	<ListTable
		{columns}
		{rows}
		{loading}
		error={loadError}
		{total}
		{page}
		{pageSize}
		onRetry={load}
		onPageChange={(next) => {
			page = next;
			void load();
		}}
		onPageSizeChange={(next) => {
			pageSize = next;
			page = 1;
			void load();
		}}
		actions={rowActions}
	/>

	{#snippet rowActions(row: Row)}
		<div class="flex justify-end gap-0.5">
			<Button
				variant="ghost"
				size="icon-sm"
				aria-label={tk('preview')}
				title={tk('preview')}
				onclick={() => goto(`/bi/dashboard?id=${String(row.id ?? '')}`)}
			>
				<AppIcon name="eye" size={14} />
			</Button>
			<Button
				variant="ghost"
				size="icon-sm"
				aria-label={tk('openDesigner')}
				title={tk('openDesigner')}
				onclick={() => goto(`/bi/designer?id=${String(row.id ?? '')}`)}
			>
				<AppIcon name="pencil-ruler" size={14} />
			</Button>
			<Button
				variant="ghost"
				size="icon-sm"
				aria-label={tk('revisionHistory')}
				title={tk('revisionHistory')}
				onclick={() => openRevisions(row)}
			>
				<AppIcon name="logs" size={14} />
			</Button>
			<Button
				variant="ghost"
				size="icon-sm"
				aria-label={tc('actions.copy')}
				title={tc('actions.copy')}
				disabled={copyBusyId === String(row.id)}
				onclick={() => handleCopy(row)}
			>
				<AppIcon name="layout-template" size={14} />
			</Button>
			<Button
				variant="ghost"
				size="icon-sm"
				aria-label={tc('actions.edit')}
				onclick={() => openEdit(row)}
			>
				<AppIcon name="pencil" size={14} />
			</Button>
			{#if !row.isBuiltIn}
				<Button
					variant="ghost"
					size="icon-sm"
					class="text-destructive hover:text-destructive"
					aria-label={tc('actions.delete')}
					onclick={() => {
						deleteTarget = row;
						deleteOpen = true;
					}}
				>
					<AppIcon name="trash-2" size={14} />
				</Button>
			{/if}
		</div>
	{/snippet}

	<DrawerForm
		bind:open={drawerOpen}
		title={editing
			? `${tc('actions.edit')} · ${t('routes.bi.manage')}`
			: `${tc('actions.create')} · ${t('routes.bi.manage')}`}
		{fields}
		{initial}
		loading={saving}
		onSubmit={handleSubmit}
	/>

	<ConfirmDialog
		bind:open={deleteOpen}
		title={tc('actions.deleteConfirm')}
		description={String(deleteTarget?.name ?? '')}
		confirmText={tc('actions.delete')}
		loading={deleting}
		onConfirm={confirmDelete}
	/>

	{#if revisionsOpen && revisionsTarget}
		<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3">
			<div
				role="dialog"
				aria-modal="true"
				aria-label={tk('revisionTitle')}
				class="flex max-h-[84vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border bg-card shadow-lg"
			>
				<div class="flex items-center justify-between border-b px-4 py-3">
					<div class="text-sm font-semibold text-gowind-primary">
						{tk('revisionTitle')} · {String(revisionsTarget.name ?? '')}
					</div>
					<button
						type="button"
						class="rounded-md p-1 text-gowind-secondary hover:bg-muted"
						aria-label={tc('actions.close')}
						onclick={() => (revisionsOpen = false)}
					>
						<AppIcon name="x" size={16} />
					</button>
				</div>
				<div class="flex-1 overflow-y-auto p-4">
					<ListTable
						columns={revisionColumns}
						rows={revisions as unknown as Row[]}
						loading={revisionsLoading}
						error={revisionsError}
						onRetry={() => { if (revisionsTarget?.id) void loadRevisions(String(revisionsTarget.id)); }}
						total={revisions.length}
						page={1}
						pageSize={Math.max(10, revisions.length)}
						actions={revisionActions}
					/>
				</div>
				<div class="flex justify-end border-t px-4 py-3">
					<Button variant="outline" onclick={() => (revisionsOpen = false)}>
						{tc('actions.close')}
					</Button>
				</div>
			</div>
		</div>
	{/if}


</div>

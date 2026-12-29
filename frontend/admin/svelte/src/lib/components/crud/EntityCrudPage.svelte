<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { PaginationQuery } from '@go-wind/admin-core';
	import { t } from '#lib/core/i18n.svelte.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import ListTable, { type TableColumn } from './ListTable.svelte';
	import SearchForm, { type SearchField } from './SearchForm.svelte';
	import DrawerForm, { type FormField } from './DrawerForm.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import ExportButton from './ExportButton.svelte';
	import ImportButton from './ImportButton.svelte';
	import TableActions from './TableActions.svelte';

	export interface CrudDataSource {
		list: (
			query: PaginationQuery,
		) => Promise<{ items?: unknown[] | undefined; total?: string | number | undefined }>;
		create?: (values: Record<string, unknown>) => Promise<unknown>;
		update?: (id: string, values: Record<string, unknown>) => Promise<unknown>;
		remove?: (id: string) => Promise<unknown>;
	}

	let {
		title,
		columns,
		fields = [],
		searchFields = [],
		data,
		allowCreate = true,
		allowEdit = true,
		allowDelete = true,
		defaultValues,
		toolbar,
		formExtra,
		extraActions,
		exportEnabled = true,
		importEnabled = true,
	}: {
		title?: string;
		columns: TableColumn[];
		fields?: FormField[];
		searchFields?: SearchField[];
		data: CrudDataSource;
		allowCreate?: boolean;
		allowEdit?: boolean;
		allowDelete?: boolean;
		defaultValues?: Record<string, unknown>;
		toolbar?: Snippet;
		formExtra?: Snippet<[Record<string, unknown>]>;
		extraActions?: Snippet<[Record<string, unknown>]>;
		exportEnabled?: boolean;
		importEnabled?: boolean;
	} = $props();

	const tc = (key: string, params?: Record<string, string | number>) =>
		t(key, params, { ns: 'common' });

	let searchValues = $state<Record<string, string>>({});
	let rows = $state<Record<string, unknown>[]>([]);
	let total = $state(0);
	let page = $state(1);
	let pageSize = $state(10);
	let loading = $state(false);
	let loadError = $state<string | null>(null);

	let drawerOpen = $state(false);
	let editing = $state<Record<string, unknown> | null>(null);
	let saving = $state(false);

	let selectedRows = $state<Record<string, unknown>[]>([]);
	let batchOpen = $state(false);
	let batchDeleting = $state(false);

	let deleteOpen = $state(false);
	let deleteTarget = $state<Record<string, unknown> | null>(null);
	let deleting = $state(false);

	const canCreate = $derived(allowCreate && !!data.create && fields.length > 0);
	const canEdit = $derived(allowEdit && !!data.update && fields.length > 0);
	const canDelete = $derived(allowDelete && !!data.remove);
	const showActions = $derived(canEdit || canDelete || !!extraActions);
	const hasActiveFilters = $derived(
		Object.values(searchValues).some((value) => value !== '' && value !== undefined),
	);
	const emptyTitle = $derived(
		hasActiveFilters
			? tc('crud.emptyFilteredTitle')
			: tc('crud.emptyTitle'),
	);
	const emptyDescription = $derived(
		hasActiveFilters
			? tc('crud.emptyFilteredDesc')
			: tc('crud.emptyDesc'),
	);
	const emptyActionLabel = $derived(
		hasActiveFilters ? tc('crud.clearFilters') : canCreate ? tc('actions.create') : undefined,
	);

	const initial = $derived.by(() => {
		if (!fields.length) return undefined;
		if (editing) {
			const picked: Record<string, unknown> = {};
			for (const field of fields) picked[field.name] = editing[field.name] ?? '';
			return picked;
		}
		return defaultValues;
	});

	async function load(): Promise<void> {
		loading = true;
		loadError = null;
		try {
			const formValues: Record<string, unknown> = {};
			for (const field of searchFields) {
				const value = searchValues[field.name];
				if (value !== undefined && value !== '') {
					const queryKey = field.name.includes('__')
						? field.name
						: field.name.replace(/[A-Z]/g, (ch) => `_${ch.toLowerCase()}`);
					formValues[queryKey] = value;
				}
			}
			const query = new PaginationQuery({ paging: { page, pageSize }, formValues });
			const resp = await data.list(query);
			rows = (resp.items ?? []) as Record<string, unknown>[];
			total = Number(resp.total ?? 0);
			selectedRows = [];
		} catch (error) {
			console.error('[CrudPage] list failed:', error);
			loadError = getErrorMsg(error);
		} finally {
			loading = false;
		}
	}

	function handleSearch(): void {
		page = 1;
		void load();
	}

	function handleReset(): void {
		searchValues = {};
		page = 1;
		void load();
	}

	function changePage(next: number): void {
		page = next;
		void load();
	}

	function changePageSize(next: number): void {
		pageSize = next;
		page = 1;
		void load();
	}

	function openCreate(): void {
		editing = null;
		drawerOpen = true;
	}

	function openEdit(row: Record<string, unknown>): void {
		editing = row;
		drawerOpen = true;
	}

	function handleEmptyAction(): void {
		if (hasActiveFilters) handleReset();
		else if (canCreate) openCreate();
	}

	async function handleSubmit(values: Record<string, unknown>): Promise<void> {
		saving = true;
		try {
			const payload = Object.fromEntries(
				Object.entries(values).filter(([, value]) => value !== undefined && value !== ''),
			);
			if (editing?.id) {
				await data.update?.(String(editing.id), payload);
			} else {
				await data.create?.(payload);
			}
			toast.success(tc('actions.operationSuccess'));
			drawerOpen = false;
			await load();
		} finally {
			saving = false;
		}
	}

	function openDelete(row: Record<string, unknown>): void {
		deleteTarget = row;
		deleteOpen = true;
	}

	async function confirmBatchDelete(): Promise<void> {
		if (!selectedRows.length || batchDeleting) return;
		batchDeleting = true;
		try {
			for (const row of selectedRows) {
				if (row.id !== undefined) await data.remove?.(String(row.id));
			}
			toast.success(tc('actions.deleteSuccess'));
			batchOpen = false;
			selectedRows = [];
			await load();
		} catch (error) {
			console.error('[CrudPage] batch delete failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			batchDeleting = false;
		}
	}

	async function importRows(records: Record<string, unknown>[]): Promise<void> {
		if (!data.create) return;
		for (const record of records) {
			await data.create(record);
		}
		await load();
	}

	async function confirmDelete(): Promise<void> {
		if (!deleteTarget?.id) return;
		deleting = true;
		try {
			await data.remove?.(String(deleteTarget.id));
			toast.success(tc('actions.deleteSuccess'));
			deleteOpen = false;
			deleteTarget = null;
			await load();
		} catch (error) {
			console.error('[CrudPage] delete failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			deleting = false;
		}
	}

	onMount(() => {
		void load();
	});
</script>

<div class="flex flex-col gap-4">
	<header class="flex flex-wrap items-start justify-between gap-3">
		<div class="min-w-0">
			{#if title}
				<h1 class="truncate text-lg font-semibold tracking-tight text-gowind-primary">{title}</h1>
			{/if}
		</div>
		<div class="flex flex-wrap items-center gap-2">
			{#if toolbar}
				{@render toolbar()}
			{/if}
			{#if selectedRows.length > 0 && canDelete}
				<span class="text-xs text-gowind-secondary">{tc('crud.selected', { count: selectedRows.length })}</span>
				<Button variant="destructive" size="sm" onclick={() => (batchOpen = true)}>
					{tc('actions.batchDelete')}
				</Button>
			{/if}
			{#if canCreate && importEnabled && fields.length > 0}
				<ImportButton {columns} {fields} onImport={importRows} />
			{/if}
			{#if exportEnabled}
				<ExportButton rows={rows} columns={columns} filename={title ?? 'export'} />
			{/if}
			{#if canCreate}
				<Button onclick={openCreate} disabled={loading}>
					<AppIcon name="plus" size={15} />
					{tc('actions.create')}
				</Button>
			{/if}
		</div>
	</header>

	{#if searchFields.length > 0}
		<section class="rounded-xl border border-border bg-card p-4 shadow-card md:p-5" aria-label={tc('crud.searchRegion')}>
			<SearchForm
				fields={searchFields}
				bind:values={searchValues}
				{loading}
				onSearch={handleSearch}
				onReset={handleReset}
			/>
		</section>
	{/if}

	<ListTable
		{columns}
		{rows}
		{loading}
		error={loadError}
		{total}
		{page}
		{pageSize}
		{emptyTitle}
		{emptyDescription}
		{emptyActionLabel}
		onEmptyAction={handleEmptyAction}
		onRetry={load}
		onPageChange={changePage}
		onPageSizeChange={changePageSize}
		actions={showActions ? rowActions : undefined}
		selectable={canDelete}
		bind:selectedRows
	/>

	{#snippet rowActions(row: Record<string, unknown>)}
		<TableActions>
			{#if extraActions}
				{@render extraActions(row)}
			{/if}
			{#if canEdit}
				<Button
					variant="ghost"
					size="icon-sm"
					aria-label={tc('actions.edit')}
					title={tc('actions.edit')}
					onclick={() => openEdit(row)}
				>
					<AppIcon name="pencil" size={14} />
				</Button>
			{/if}
			{#if canDelete}
				<Button
					variant="ghost"
					size="icon-sm"
					class="text-destructive hover:text-destructive"
					aria-label={tc('actions.delete')}
					title={tc('actions.delete')}
					onclick={() => openDelete(row)}
				>
					<AppIcon name="trash-2" size={14} />
				</Button>
			{/if}
		</TableActions>
	{/snippet}

	{#if canCreate || canEdit}
		<DrawerForm
			bind:open={drawerOpen}
			title={editing
				? `${tc('actions.edit')} · ${title ?? ''}`
				: `${tc('actions.create')} · ${title ?? ''}`}
			{fields}
			{initial}
			loading={saving}
			onSubmit={handleSubmit}
			extra={formExtra}
		/>
	{/if}

	{#if canDelete}
		<ConfirmDialog
			bind:open={batchOpen}
			title={tc('actions.batchDeleteConfirm', { count: selectedRows.length })}
			confirmText={tc('actions.batchDelete')}
			loading={batchDeleting}
			onConfirm={confirmBatchDelete}
		/>
		<ConfirmDialog
			bind:open={deleteOpen}
			title={tc('actions.deleteConfirm')}
			description={String(deleteTarget?.name ?? deleteTarget?.username ?? deleteTarget?.title ?? '')}
			confirmText={tc('actions.delete')}
			loading={deleting}
			onConfirm={confirmDelete}
		/>
	{/if}
</div>

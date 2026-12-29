<script lang="ts">
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { PaginationQuery } from '@go-wind/admin-core';
	import type { identityservicev1_Position } from '#api/generated/admin/service/v1/index.js';
	import {
		createPosition,
		deletePosition,
		fetchListPositions,
		updatePosition,
	} from '#api/hooks/position.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import ListTable, { type TableColumn } from '#lib/components/crud/ListTable.svelte';
	import SearchForm from '#lib/components/crud/SearchForm.svelte';
	import DrawerForm, { type FormField } from '#lib/components/crud/DrawerForm.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';

	const tc = (key: string, params?: Record<string, string | number>) =>
		t(key, params, { ns: 'common' });
	const tp = (key: string) => t(`pages.position.${key}`);

	let searchValues = $state<Record<string, string>>({ name: '' });
	let rows = $state<identityservicev1_Position[]>([]);
	let total = $state(0);
	let page = $state(1);
	let pageSize = $state(10);
	let loading = $state(false);
	let loadError = $state<string | null>(null);

	let drawerOpen = $state(false);
	let editing = $state<identityservicev1_Position | null>(null);
	let saving = $state(false);

	let deleteOpen = $state(false);
	let deleteTarget = $state<identityservicev1_Position | null>(null);
	let deleting = $state(false);

	const columns = $derived<TableColumn[]>([
		{ key: 'name', label: tp('name') },
		{ key: 'code', label: tp('code') },
		{ key: 'type', label: tp('type') },
		{ key: 'status', label: tp('status') },
		{ key: 'headcount', label: tp('headcount'), align: 'right' },
		{ key: 'sortOrder', label: tp('sortOrder'), align: 'right' },
		{ key: 'description', label: tp('description') },
	]);

	const fields = $derived<FormField[]>([
		{ name: 'name', label: tp('name'), type: 'text', required: true },
		{ name: 'code', label: tp('code'), type: 'text', required: true },
		{
			name: 'type',
			label: tp('type'),
			type: 'select',
			options: ['REGULAR', 'CONTRACT', 'INTERN', 'LEADER', 'MANAGER', 'OTHER'].map((value) => ({
				label: value,
				value,
			})),
		},
		{
			name: 'status',
			label: tp('status'),
			type: 'select',
			options: [
				{ label: 'ON', value: 'ON' },
				{ label: 'OFF', value: 'OFF' },
			],
		},
		{ name: 'headcount', label: tp('headcount'), type: 'number' },
		{ name: 'sortOrder', label: tp('sortOrder'), type: 'number' },
		{ name: 'description', label: tp('description'), type: 'textarea' },
		{ name: 'remark', label: tp('remark'), type: 'textarea' },
	]);

	const initial = $derived(
		editing
			? {
					name: editing.name ?? '',
					code: editing.code ?? '',
					type: editing.type ?? '',
					status: editing.status ?? '',
					headcount: editing.headcount ?? '',
					sortOrder: editing.sortOrder ?? '',
					description: editing.description ?? '',
					remark: editing.remark ?? '',
				}
			: undefined,
	);

	async function load(): Promise<void> {
		loading = true;
		loadError = null;
		try {
			const formValues = searchValues.name ? { name: searchValues.name } : {};
			const query = new PaginationQuery({ paging: { page, pageSize }, formValues });
			const resp = await fetchListPositions(query);
			rows = resp.items ?? [];
			total = Number(resp.total ?? 0);
		} catch (error) {
			console.error('[Position] list failed:', error);
			loadError = getErrorMsg(error);
			toast.error(loadError);
		} finally {
			loading = false;
		}
	}

	function handleSearch(): void {
		page = 1;
		void load();
	}

	function handleReset(): void {
		searchValues = { name: '' };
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
		editing = row as identityservicev1_Position;
		drawerOpen = true;
	}

	async function handleSubmit(values: Record<string, unknown>): Promise<void> {
		saving = true;
		try {
			const payload = Object.fromEntries(
				Object.entries(values).filter(([, value]) => value !== undefined),
			);
			if (editing?.id) {
				await updatePosition(editing.id, payload);
			} else {
				await createPosition(payload);
			}
			toast.success(tc('actions.operationSuccess'));
			drawerOpen = false;
			await load();
		} finally {
			saving = false;
		}
	}

	function openDelete(row: Record<string, unknown>): void {
		deleteTarget = row as identityservicev1_Position;
		deleteOpen = true;
	}

	async function confirmDelete(): Promise<void> {
		if (!deleteTarget?.id) return;
		deleting = true;
		try {
			await deletePosition(deleteTarget.id);
			toast.success(tc('actions.deleteSuccess'));
			deleteOpen = false;
			deleteTarget = null;
			await load();
		} catch (error) {
			console.error('[Position] delete failed:', error);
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
	<div class="rounded-xl border bg-card p-5 shadow-card">
		<SearchForm
			fields={[{ name: 'name', label: tp('name') }]}
			bind:values={searchValues}
			loading={loading}
			onSearch={handleSearch}
			onReset={handleReset}
		/>
	</div>

	<div class="flex items-center justify-between">
		<h1 class="text-lg font-semibold tracking-tight text-gowind-primary">{tp('moduleName')}</h1>
		<Button onclick={openCreate} disabled={loading}>
			<AppIcon name="plus" size={15} />
			{tc('actions.create')}
		</Button>
	</div>

	<ListTable
		{columns}
		rows={rows as unknown as Record<string, unknown>[]}
		{loading}
		error={loadError}
		{total}
		{page}
		{pageSize}
		onRetry={load}
		onPageChange={changePage}
		onPageSizeChange={changePageSize}
		actions={rowActions}
	/>

	{#snippet rowActions(row: Record<string, unknown>)}
		<div class="flex justify-end gap-1">
			<Button variant="ghost" size="icon-sm" aria-label={tc('actions.edit')} onclick={() => openEdit(row)}>
				<AppIcon name="pencil" size={14} />
			</Button>
			<Button
				variant="ghost"
				size="icon-sm"
				class="text-destructive hover:text-destructive"
				aria-label={tc('actions.delete')}
				onclick={() => openDelete(row)}
			>
				<AppIcon name="trash-2" size={14} />
			</Button>
		</div>
	{/snippet}

	<DrawerForm
		bind:open={drawerOpen}
		title={editing ? `${tc('actions.edit')} · ${tp('moduleName')}` : `${tc('actions.create')} · ${tp('moduleName')}`}
		{fields}
		{initial}
		loading={saving}
		onSubmit={handleSubmit}
	/>

	<ConfirmDialog
		bind:open={deleteOpen}
		title={tc('actions.deleteConfirm')}
		description={deleteTarget?.name ?? ''}
		confirmText={tc('actions.delete')}
		loading={deleting}
		onConfirm={confirmDelete}
	/>
</div>

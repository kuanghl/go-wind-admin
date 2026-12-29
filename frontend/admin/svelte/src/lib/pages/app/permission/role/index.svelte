<script lang="ts">
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { makeUpdateMask, PaginationQuery } from '@go-wind/admin-core';
	import type { permissionservicev1_Role } from '#api/generated/admin/service/v1/index.js';
	import { apiClient } from '#api/client.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import ListTable, { type TableColumn } from '#lib/components/crud/ListTable.svelte';
	import SearchForm from '#lib/components/crud/SearchForm.svelte';
	import DrawerForm, { type FormField } from '#lib/components/crud/DrawerForm.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import RoleFormExtra from './RoleFormExtra.svelte';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { tf } from '#lib/core/field-label.js';

	type RefItem = { id?: string; name?: string; code?: string; parentId?: string };
	interface FieldPermissionEntry {
		resource?: string;
		hiddenFields?: string[];
	}

	const tc = (key: string) => t(key, undefined, { ns: 'common' });

	const FIELD_RESOURCES: Array<{ resource: string; fields: string[] }> = [
		{
			resource: 'User',
			fields: ['email', 'mobile', 'telephone', 'address', 'region', 'lastLoginAt', 'lastLoginIp'],
		},
		{ resource: 'Role', fields: ['permissions'] },
	];

	let searchValues = $state<Record<string, string>>({ name: '', code: '' });
	let rows = $state<Record<string, unknown>[]>([]);
	let total = $state(0);
	let page = $state(1);
	let pageSize = $state(10);
	let loading = $state(false);
	let loadError = $state<string | null>(null);

	let permissions = $state<RefItem[]>([]);
	let orgUnits = $state<RefItem[]>([]);
	let roles = $state<RefItem[]>([]);

	let drawerOpen = $state(false);
	let editing = $state<permissionservicev1_Role | null>(null);
	let saving = $state(false);

	let deleteOpen = $state(false);
	let deleteTarget = $state<permissionservicev1_Role | null>(null);
	let deleting = $state(false);

	const columns = $derived<TableColumn[]>([
		{ key: 'name', label: tf('name') },
		{ key: 'code', label: tf('code') },
		{ key: 'type', label: tf('type') },
		{ key: 'status', label: tf('status'), tag: true },
		{ key: 'dataScope', label: tf('dataScope') },
		{ key: 'sortOrder', label: tf('sortOrder'), align: 'right' },
		{ key: 'description', label: tf('description') },
		{ key: 'createdAt', label: tf('createdAt') },
	]);
	const parentOptions = $derived.by(() => {
		const excluded = new Set<string>();
		if (editing?.id) {
			const rootId = String(editing.id);
			excluded.add(rootId);
			const children = new Map<string, string[]>();
			for (const role of roles) {
				const pid = String(role.parentId ?? '0');
				const list = children.get(pid) ?? [];
				list.push(String(role.id));
				children.set(pid, list);
			}
			const queue = [rootId];
			while (queue.length > 0) {
				const current = queue.shift()!;
				for (const child of children.get(current) ?? []) {
					if (excluded.has(child)) continue;
					excluded.add(child);
					queue.push(child);
				}
			}
		}
		return roles
			.filter((role) => role.id && !excluded.has(String(role.id)))
			.map((role) => ({
				label: role.name || role.code || String(role.id),
				value: String(role.id),
			}));
	});

	const fields = $derived<FormField[]>([
		{ name: 'name', label: tf('name'), type: 'text', required: true },
		{ name: 'code', label: tf('code'), type: 'text' },
		{
			name: 'type',
			label: tf('type'),
			type: 'select',
			options: ['SYSTEM', 'TEMPLATE', 'TENANT'].map((value) => ({ label: value, value })),
		},
		{
			name: 'status',
			label: tf('status'),
			type: 'select',
			options: [
				{ label: 'ON', value: 'ON' },
				{ label: 'OFF', value: 'OFF' },
			],
		},
		{
			name: 'dataScope',
			label: tf('dataScope'),
			type: 'select',
			options: ['ALL', 'UNIT_ONLY', 'UNIT_AND_CHILD', 'SELECTED_UNITS', 'SELF'].map((value) => ({
				label: value,
				value,
			})),
		},
		{ name: 'sortOrder', label: tf('sortOrder'), type: 'number' },
		{ name: 'parentId', label: tf('parentId'), type: 'select', options: parentOptions },
		{ name: 'homePath', label: tf('homePath'), type: 'text' },
		{ name: 'description', label: tf('description'), type: 'textarea' },
	]);

	const initial = $derived.by(() => {
		if (editing) {
			return {
				name: editing.name ?? '',
				code: editing.code ?? '',
				type: editing.type ?? '',
				status: editing.status ?? 'ON',
				dataScope: editing.dataScope ?? 'ALL',
				sortOrder: editing.sortOrder ?? 1,
				parentId: editing.parentId ?? '',
				homePath: editing.homePath ?? '',
				description: editing.description ?? '',
				permissions: [...(editing.permissions ?? [])],
				orgUnits: [...(editing.orgUnits ?? [])],
				fieldPermissions: (editing.fieldPermissions ?? []).map((entry) => ({
					resource: entry.resource ?? '',
					hiddenFields: [...(entry.hiddenFields ?? [])],
				})),
			};
		}
		return {
			status: 'ON',
			dataScope: 'ALL',
			sortOrder: 1,
			permissions: [],
			orgUnits: [],
			fieldPermissions: [],
		};
	});

	async function load(): Promise<void> {
		loading = true;
		loadError = null;
		try {
			const formValues: Record<string, unknown> = {};
			if (searchValues.name) formValues.name = searchValues.name;
			if (searchValues.code) formValues.code = searchValues.code;
			const query = new PaginationQuery({ paging: { page, pageSize }, formValues });
			const resp = await apiClient.roleService.List(query.toRawParams() as never);
			rows = (resp.items ?? []) as Record<string, unknown>[];
			total = Number(resp.total ?? 0);
		} catch (error) {
			console.error('[Role] list failed:', error);
			loadError = getErrorMsg(error);
			toast.error(loadError);
		} finally {
			loading = false;
		}
	}

	async function loadRefData(): Promise<void> {
		try {
			const [permResp, orgResp, roleResp] = await Promise.all([
				apiClient.permissionService.List({ page: 1, pageSize: 1000 } as never),
				apiClient.orgUnitService.List({ page: 1, pageSize: 1000 } as never),
				apiClient.roleService.List({ page: 1, pageSize: 1000 } as never),
			]);
			permissions = (permResp.items ?? []) as RefItem[];
			orgUnits = (orgResp.items ?? []) as RefItem[];
			roles = (roleResp.items ?? []) as RefItem[];
		} catch (error) {
			console.error('[Role] load permission/org data failed:', error);
		}
	}

	function openCreate(): void {
		editing = null;
		drawerOpen = true;
	}

	function openEdit(row: Record<string, unknown>): void {
		editing = row as permissionservicev1_Role;
		drawerOpen = true;
	}

	function openDelete(row: Record<string, unknown>): void {
		deleteTarget = row as permissionservicev1_Role;
		deleteOpen = true;
	}

	async function handleSubmit(values: Record<string, any>): Promise<void> {
		saving = true;
		try {
			const payload: Record<string, unknown> = {};
			for (const key of [
				'name',
				'code',
				'type',
				'status',
				'dataScope',
				'sortOrder',
				'parentId',
				'homePath',
				'description',
			]) {
				const value = values[key];
				if (value !== undefined && value !== '') payload[key] = value;
			}
			payload.parentId = values.parentId ? String(values.parentId) : '0';
			payload.permissions = Array.isArray(values.permissions) ? values.permissions : [];
			if (values.dataScope === 'SELECTED_UNITS') {
				payload.orgUnits = Array.isArray(values.orgUnits) ? values.orgUnits : [];
			}
			payload.fieldPermissions = (
				(Array.isArray(values.fieldPermissions) ? values.fieldPermissions : []) as FieldPermissionEntry[]
			)
				.map((entry) => ({
					resource: entry.resource,
					hiddenFields: entry.hiddenFields ?? [],
				}))
				.filter((entry) => (entry.hiddenFields ?? []).length > 0);

			if (editing?.id) {
				await apiClient.roleService.Update({
					id: String(editing.id),
					data: payload as never,
					updateMask: makeUpdateMask(Object.keys(payload)),
				} as never);
			} else {
				await apiClient.roleService.Create({ data: payload as never } as never);
			}
			toast.success(tc('actions.operationSuccess'));
			drawerOpen = false;
			await Promise.all([load(), loadRefData()]);
		} finally {
			saving = false;
		}
	}

	async function confirmDelete(): Promise<void> {
		if (!deleteTarget?.id) return;
		deleting = true;
		try {
			await apiClient.roleService.Delete({ id: String(deleteTarget.id) });
			toast.success(tc('actions.deleteSuccess'));
			deleteOpen = false;
			deleteTarget = null;
			await Promise.all([load(), loadRefData()]);
		} catch (error) {
			console.error('[Role] delete failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			deleting = false;
		}
	}

	onMount(() => {
		void load();
		void loadRefData();
	});
</script>

{#snippet roleFormExtra(values: Record<string, any>)}
	<RoleFormExtra {values} {permissions} {orgUnits} />
{/snippet}

<div class="flex flex-col gap-4">
	<div class="rounded-xl border bg-card p-5 shadow-card">
		<SearchForm
			fields={[
				{ name: 'name', label: tf('name') },
				{ name: 'code', label: tf('code') },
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

	<div class="flex items-center justify-between">
		<h1 class="text-lg font-semibold tracking-tight text-gowind-primary">{t('routes.permission.role')}</h1>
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

	{#snippet rowActions(row: Record<string, unknown>)}
		<div class="flex justify-end gap-1">
			<Button
				variant="ghost"
				size="icon-sm"
				aria-label={tc('actions.edit')}
				onclick={() => openEdit(row)}
			>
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
		title={editing
			? `${tc('actions.edit')} · ${t('routes.permission.role')}`
			: `${tc('actions.create')} · ${t('routes.permission.role')}`}
		{fields}
		{initial}
		loading={saving}
		onSubmit={handleSubmit}
		extra={roleFormExtra}
	/>

	<ConfirmDialog
		bind:open={deleteOpen}
		title={tc('actions.deleteConfirm')}
		description={String(deleteTarget?.name ?? '')}
		confirmText={tc('actions.delete')}
		loading={deleting}
		onConfirm={confirmDelete}
	/>
</div>

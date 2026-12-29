<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { toast } from 'svelte-sonner';
	import { makeUpdateMask, PaginationQuery } from '@go-wind/admin-core';
	import type {
		identityservicev1_OrgUnit,
		identityservicev1_User,
	} from '#api/generated/admin/service/v1/index.js';
	import { apiClient } from '#api/client.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import ListTable, { type TableColumn } from '#lib/components/crud/ListTable.svelte';
	import SearchForm from '#lib/components/crud/SearchForm.svelte';
	import DrawerForm, { type FormField } from '#lib/components/crud/DrawerForm.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import PrintTemplatePrintModal from '#lib/components/print/PrintTemplatePrintModal.svelte';
	import { openPrintDialog } from '#lib/stores/print-dialog.svelte.js';
	import { isFieldHidden } from '#lib/core/access.svelte.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { tf } from '#lib/core/field-label.js';

	type OrgNode = identityservicev1_OrgUnit & { children?: OrgNode[] };
	interface OrgRow {
		node: OrgNode;
		depth: number;
		hasChildren: boolean;
	}

	const tc = (key: string, params?: Record<string, string | number>) =>
		t(key, params, { ns: 'common' });

	let orgTree = $state<OrgNode[]>([]);
	let expandedOrgs = $state<Record<string, boolean>>({});
	let selectedOrgId = $state('');

	let searchValues = $state<Record<string, string>>({ username: '' });
	let rows = $state<Record<string, unknown>[]>([]);
	let total = $state(0);
	let page = $state(1);
	let pageSize = $state(10);
	let loading = $state(false);
	let loadError = $state<string | null>(null);
	let selectedRows = $state<Record<string, unknown>[]>([]);

	let drawerOpen = $state(false);
	let editing = $state<identityservicev1_User | null>(null);
	let saving = $state(false);

	let deleteOpen = $state(false);
	let deleteTarget = $state<identityservicev1_User | null>(null);
	let deleting = $state(false);

	const orgRows = $derived.by<OrgRow[]>(() => {
		const out: OrgRow[] = [];
		const walk = (nodes: OrgNode[], depth: number) => {
			for (const node of nodes) {
				const children = (node.children ?? []) as OrgNode[];
				out.push({ node, depth, hasChildren: children.length > 0 });
				if (children.length > 0 && expandedOrgs[String(node.id)] !== false) {
					walk(children, depth + 1);
				}
			}
		};
		walk(orgTree, 0);
		return out;
	});

	const allColumns = $derived<TableColumn[]>([
		{ key: 'username', label: tf('username') },
		{ key: 'realname', label: tf('realname') },
		{ key: 'nickname', label: tf('nickname') },
		{ key: 'email', label: tf('email') },
		{ key: 'mobile', label: tf('mobile') },
		{ key: 'roleNames', label: tf('roleNames') },
		{ key: 'status', label: tf('status'), tag: true },
		{ key: 'createdAt', label: tf('createdAt') },
	]);
	const columns = $derived(
		allColumns.filter(
			(column) =>
				!['email', 'mobile', 'telephone', 'address', 'region'].includes(column.key) ||
				!isFieldHidden('User', column.key),
		),
	);

	const fields = $derived<FormField[]>([
		{ name: 'username', label: tf('username'), type: 'text', required: true },
		{ name: 'password', label: tf('password'), type: 'text' },
		{ name: 'realname', label: tf('realname'), type: 'text' },
		{ name: 'nickname', label: tf('nickname'), type: 'text' },
		{ name: 'email', label: tf('email'), type: 'text' },
		{ name: 'mobile', label: tf('mobile'), type: 'text' },
		{ name: 'orgUnitId', label: tf('orgUnitId'), type: 'text' },
		{ name: 'positionId', label: tf('positionId'), type: 'text' },
		{
			name: 'status',
			label: tf('status'),
			type: 'select',
			options: ['NORMAL', 'DISABLED', 'LOCKED', 'CLOSED', 'EXPIRED', 'PENDING'].map((value) => ({
				label: value,
				value,
			})),
		},
		{ name: 'description', label: tf('description'), type: 'textarea' },
	]);

	const initial = $derived(
		editing
			? {
					username: editing.username ?? '',
					password: '',
					realname: editing.realname ?? '',
					nickname: editing.nickname ?? '',
					email: editing.email ?? '',
					mobile: editing.mobile ?? '',
					orgUnitId: editing.orgUnitId ?? '',
					positionId: editing.positionId ?? '',
					status: editing.status ?? '',
					description: editing.description ?? '',
				}
			: { status: 'NORMAL' },
	);

	function sortOrgNodes(list: OrgNode[]): void {
		list.sort(
			(a, b) =>
				(a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
				String(a.name ?? '').localeCompare(String(b.name ?? '')),
		);
		for (const node of list) {
			if (node.children?.length) sortOrgNodes(node.children);
		}
	}

	function buildOrgTree(items: OrgNode[]): OrgNode[] {
		if (items.some((item) => item.children && item.children.length > 0)) {
			const roots = items.map((item) => item);
			sortOrgNodes(roots);
			return roots;
		}
		const map = new Map<string, OrgNode>();
		for (const item of items) map.set(String(item.id), { ...item, children: [] });
		const roots: OrgNode[] = [];
		for (const node of map.values()) {
			const parentId = node.parentId ? String(node.parentId) : '';
			const parent =
				parentId && parentId !== '0' && parentId !== String(node.id)
					? map.get(parentId)
					: undefined;
			if (parent) (parent.children as OrgNode[]).push(node);
			else roots.push(node);
		}
		sortOrgNodes(roots);
		return roots;
	}

	async function loadOrgTree(): Promise<void> {
		try {
			const resp = await apiClient.orgUnitService.List({ page: 1, pageSize: 1000 } as never);
			const items = (resp.items ?? []) as OrgNode[];
			orgTree = buildOrgTree(items);
			const next: Record<string, boolean> = {};
			for (const item of items) next[String(item.id)] = expandedOrgs[String(item.id)] ?? true;
			expandedOrgs = next;
		} catch (error) {
			console.error('[UserList] load org tree failed:', error);
		}
	}

	async function load(): Promise<void> {
		loading = true;
		loadError = null;
		try {
			const formValues: Record<string, unknown> = {};
			if (searchValues.username) formValues.username = searchValues.username;
			if (selectedOrgId) formValues.org_unit_id = selectedOrgId;
			const query = new PaginationQuery({ paging: { page, pageSize }, formValues });
			const resp = await apiClient.userService.List(query.toRawParams() as never);
			rows = (resp.items ?? []) as Record<string, unknown>[];
			total = Number(resp.total ?? 0);
			selectedRows = [];
		} catch (error) {
			console.error('[UserList] list failed:', error);
			loadError = getErrorMsg(error);
			toast.error(loadError);
		} finally {
			loading = false;
		}
	}

	function toggleOrg(node: OrgNode): void {
		const id = String(node.id);
		expandedOrgs[id] = expandedOrgs[id] === false;
	}

	function selectOrg(orgId: string): void {
		selectedOrgId = orgId;
		page = 1;
		void load();
	}

	function handleReset(): void {
		searchValues = { username: '' };
		selectedOrgId = '';
		page = 1;
		void load();
	}

	function openCreate(): void {
		editing = null;
		drawerOpen = true;
	}

	function openEdit(row: Record<string, unknown>): void {
		editing = row as identityservicev1_User;
		drawerOpen = true;
	}

	function openDelete(row: Record<string, unknown>): void {
		deleteTarget = row as identityservicev1_User;
		deleteOpen = true;
	}

	async function handleSubmit(values: Record<string, unknown>): Promise<void> {
		saving = true;
		try {
			const payload = Object.fromEntries(
				Object.entries(values).filter(
					([key, value]) => key !== 'password' && value !== undefined && value !== '',
				),
			);
			const password = String(values.password ?? '');
			if (editing?.id) {
				await apiClient.userService.Update({
					id: String(editing.id),
					data: payload as never,
					password: password || undefined,
					updateMask: makeUpdateMask(Object.keys(payload)),
				} as never);
			} else {
				await apiClient.userService.Create({
					data: payload as never,
					password,
				} as never);
			}
			toast.success(tc('actions.operationSuccess'));
			drawerOpen = false;
			await load();
		} finally {
			saving = false;
		}
	}

	async function confirmDelete(): Promise<void> {
		if (!deleteTarget?.id) return;
		deleting = true;
		try {
			await apiClient.userService.Delete({ id: String(deleteTarget.id) });
			toast.success(tc('actions.deleteSuccess'));
			deleteOpen = false;
			deleteTarget = null;
			await load();
		} catch (error) {
			console.error('[UserList] delete failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			deleting = false;
		}
	}

	onMount(() => {
		void loadOrgTree();
		void load();
	});
</script>

<div class="flex min-h-[560px] gap-4">
	<aside class="w-60 shrink-0 rounded-xl border bg-card p-3 shadow-card">
		<div class="mb-2 px-1 text-xs font-medium text-gowind-secondary">{tf('orgUnit')}</div>
		<div class="flex max-h-[calc(100vh-260px)] flex-col gap-0.5 overflow-y-auto">
			<button
				type="button"
				class="rounded-md px-2 py-1.5 text-left text-sm transition-colors {selectedOrgId === ''
					? 'bg-accent font-medium text-primary'
					: 'text-gowind-regular hover:bg-muted'}"
				onclick={() => selectOrg('')}
			>
				{tc('layout.all')}
			</button>
			{#each orgRows as row (row.node.id ?? `${row.depth}-${row.node.name}`)}
				<div class="flex items-center" style="padding-left: {row.depth * 14}px">
					{#if row.hasChildren}
						<button
							type="button"
							class="rounded p-0.5 text-gowind-secondary hover:bg-muted"
							aria-label="toggle"
							onclick={() => toggleOrg(row.node)}
						>
							<AppIcon
								name={expandedOrgs[String(row.node.id)] === false
									? 'chevron-right'
									: 'chevron-down'}
								size={12}
							/>
						</button>
					{:else}
						<span class="inline-block w-[16px]"></span>
					{/if}
					<button
						type="button"
						class="min-w-0 flex-1 truncate rounded-md px-2 py-1.5 text-left text-sm transition-colors {selectedOrgId ===
						String(row.node.id)
							? 'bg-accent font-medium text-primary'
							: 'text-gowind-regular hover:bg-muted'}"
						onclick={() => selectOrg(String(row.node.id ?? ''))}
					>
						{row.node.name ?? '-'}
					</button>
				</div>
			{/each}
		</div>
	</aside>

	<div class="flex min-w-0 flex-1 flex-col gap-4">
		<div class="rounded-xl border bg-card p-5 shadow-card">
			<SearchForm
				fields={[{ name: 'username', label: tf('username') }]}
				bind:values={searchValues}
				{loading}
				onSearch={() => {
					page = 1;
					void load();
				}}
				onReset={handleReset}
			/>
		</div>

		<div class="flex items-center justify-between">
			<h1 class="text-lg font-semibold tracking-tight text-gowind-primary">
				{t('routes.opm.user')}{selectedOrgId ? ` · ${tf('selectedOrg')}` : ''}
			</h1>
			<div class="flex items-center gap-2">
				<Button
					variant="outline"
					size="sm"
					disabled={selectedRows.length === 0 || loading}
					onclick={() => void openPrintDialog('system/user', selectedRows)}
				>
					<AppIcon name="printer" size={14} />
					{t('pages.printTemplate.batchPrint')}
					{#if selectedRows.length > 0}({selectedRows.length}){/if}
				</Button>
				<Button variant="outline" size="sm" onclick={load} disabled={loading}>
					{tc('actions.refresh')}
				</Button>
				<Button onclick={openCreate} disabled={loading}>
					<AppIcon name="plus" size={15} />
					{tc('actions.create')}
				</Button>
			</div>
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
			selectable={true}
			bind:selectedRows
		/>
	</div>
</div>

<PrintTemplatePrintModal />

{#snippet rowActions(row: Record<string, unknown>)}
	<div class="flex justify-end gap-1">
		<Button
			variant="ghost"
			size="icon-sm"
			aria-label={t('routes.opm.userDetail')}
			onclick={() => goto(`/opm/users/detail/${String(row.id ?? '')}`)}
		>
			<AppIcon name="eye" size={14} />
		</Button>
		<Button
			variant="ghost"
			size="icon-sm"
			aria-label={t('pages.printTemplate.print')}
			onclick={() => void openPrintDialog('system/user', row)}
		>
			<AppIcon name="printer" size={14} />
		</Button>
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
		? `${tc('actions.edit')} · ${t('routes.opm.user')}`
		: `${tc('actions.create')} · ${t('routes.opm.user')}`}
	{fields}
	{initial}
	loading={saving}
	onSubmit={handleSubmit}
/>

<ConfirmDialog
	bind:open={deleteOpen}
	title={tc('actions.deleteConfirm')}
	description={String(deleteTarget?.username ?? '')}
	confirmText={tc('actions.delete')}
	loading={deleting}
	onConfirm={confirmDelete}
/>

<script lang="ts">
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { makeUpdateMask } from '@go-wind/admin-core';
	import type { identityservicev1_OrgUnit } from '#api/generated/admin/service/v1/index.js';
	import { apiClient } from '#api/client.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import DrawerForm, { type FormField } from '#lib/components/crud/DrawerForm.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { tf } from '#lib/core/field-label.js';

	type OrgNode = identityservicev1_OrgUnit & { children?: OrgNode[] };
	interface Row {
		node: OrgNode;
		depth: number;
		hasChildren: boolean;
	}

	const tc = (key: string) => t(key, undefined, { ns: 'common' });

	let tree = $state<OrgNode[]>([]);
	let loading = $state(false);
	let expanded = $state<Record<string, boolean>>({});

	let drawerOpen = $state(false);
	let editing = $state<OrgNode | null>(null);
	let defaultParentId = $state('');
	let saving = $state(false);

	let deleteOpen = $state(false);
	let deleteTarget = $state<OrgNode | null>(null);
	let deleting = $state(false);

	const fields = $derived<FormField[]>([
		{ name: 'name', label: tf('name'), type: 'text', required: true },
		{ name: 'code', label: tf('code'), type: 'text', required: true },
		{ name: 'parentId', label: tf('parentId'), type: 'text' },
		{ name: 'sortOrder', label: tf('sortOrder'), type: 'number' },
		{ name: 'description', label: tf('description'), type: 'textarea' },
		{ name: 'remark', label: tf('remark'), type: 'textarea' },
	]);

	const initial = $derived.by(() => {
		if (editing) {
			return {
				name: editing.name ?? '',
				code: editing.code ?? '',
				parentId: editing.parentId ?? '',
				sortOrder: editing.sortOrder ?? '',
				description: editing.description ?? '',
				remark: editing.remark ?? '',
			};
		}
		return { parentId: defaultParentId, sortOrder: 1 };
	});

	function sortNodes(list: OrgNode[]): void {
		list.sort(
			(a, b) =>
				(a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
				String(a.name ?? '').localeCompare(String(b.name ?? '')),
		);
		for (const node of list) {
			if (node.children?.length) sortNodes(node.children);
		}
	}

	function buildTree(items: OrgNode[]): OrgNode[] {
		if (items.some((item) => item.children && item.children.length > 0)) {
			const roots = items.map((item) => item);
			sortNodes(roots);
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
		sortNodes(roots);
		return roots;
	}

	const rows = $derived.by<Row[]>(() => {
		const out: Row[] = [];
		const walk = (nodes: OrgNode[], depth: number) => {
			for (const node of nodes) {
				const children = (node.children ?? []) as OrgNode[];
				out.push({ node, depth, hasChildren: children.length > 0 });
				if (children.length > 0 && expanded[String(node.id)] !== false) {
					walk(children, depth + 1);
				}
			}
		};
		walk(tree, 0);
		return out;
	});

	async function load(): Promise<void> {
		loading = true;
		try {
			const resp = await apiClient.orgUnitService.List({ page: 1, pageSize: 1000 } as never);
			const items = (resp.items ?? []) as OrgNode[];
			tree = buildTree(items);
			const next: Record<string, boolean> = {};
			for (const item of items) next[String(item.id)] = expanded[String(item.id)] ?? true;
			expanded = next;
		} catch (error) {
			console.error('[OrgUnit] list failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			loading = false;
		}
	}

	function toggle(node: OrgNode): void {
		const id = String(node.id);
		expanded[id] = expanded[id] === false;
	}

	function openCreate(parentId = ''): void {
		editing = null;
		defaultParentId = parentId;
		drawerOpen = true;
	}

	function openEdit(node: OrgNode): void {
		editing = node;
		drawerOpen = true;
	}

	function openDelete(node: OrgNode): void {
		deleteTarget = node;
		deleteOpen = true;
	}

	async function handleSubmit(values: Record<string, unknown>): Promise<void> {
		saving = true;
		try {
			const payload = Object.fromEntries(
				Object.entries(values).filter(([, value]) => value !== undefined && value !== ''),
			);
			if (editing?.id) {
				await apiClient.orgUnitService.Update({
					id: String(editing.id),
					data: payload as never,
					updateMask: makeUpdateMask(Object.keys(payload)),
				} as never);
			} else {
				await apiClient.orgUnitService.Create({ data: payload as never } as never);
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
			await apiClient.orgUnitService.Delete({ id: String(deleteTarget.id) });
			toast.success(tc('actions.deleteSuccess'));
			deleteOpen = false;
			deleteTarget = null;
			await load();
		} catch (error) {
			console.error('[OrgUnit] delete failed:', error);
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
	<div class="flex items-center justify-between">
		<div class="text-sm font-semibold text-gowind-primary">{t('routes.opm.orgUnit')}</div>
		<div class="flex items-center gap-2">
			<Button variant="outline" size="sm" onclick={load} disabled={loading}>
				{tc('actions.refresh')}
			</Button>
			<Button onclick={() => openCreate()} disabled={loading}>
				<AppIcon name="plus" size={15} />
				{tc('actions.create')}
			</Button>
		</div>
	</div>

	<div class="overflow-x-auto rounded-xl border bg-card shadow-card">
		<table class="w-full border-collapse text-sm">
			<thead>
				<tr class="border-b bg-muted/40 text-left text-xs text-gowind-secondary">
					<th class="px-3 py-2.5 font-medium">{tf('name')}</th>
					<th class="px-3 py-2.5 font-medium">{tf('code')}</th>
					<th class="px-3 py-2.5 text-right font-medium">{tf('sortOrder')}</th>
					<th class="px-3 py-2.5 font-medium">{tf('createdAt')}</th>
					<th class="w-[1%] px-3 py-2.5 text-right font-medium">{tc('actions.more')}</th>
				</tr>
			</thead>
			<tbody>
				{#if loading}
					<tr>
						<td colspan="5" class="px-3 py-10 text-center text-gowind-secondary">
							{tc('crud.loading')}
						</td>
					</tr>
				{:else if rows.length === 0}
					<tr>
						<td colspan="5" class="px-3 py-10 text-center text-gowind-secondary">
							{tc('crud.noData')}
						</td>
					</tr>
				{:else}
					{#each rows as row (row.node.id ?? `${row.depth}-${row.node.name}`)}
						<tr class="border-b transition-colors last:border-0 hover:bg-muted/50">
							<td class="px-3 py-2.5">
								<div
									class="flex items-center gap-1"
									style="padding-left: {row.depth * 18}px"
								>
									{#if row.hasChildren}
										<button
											type="button"
											class="rounded p-0.5 text-gowind-secondary hover:bg-muted"
											aria-label="toggle"
											onclick={() => toggle(row.node)}
										>
											<AppIcon
												name={expanded[String(row.node.id)] === false
													? 'chevron-right'
													: 'chevron-down'}
												size={13}
											/>
										</button>
									{:else}
										<span class="inline-block w-[18px]"></span>
									{/if}
									<span class="text-gowind-regular">{row.node.name ?? '—'}</span>
								</div>
							</td>
							<td class="px-3 py-2.5">{row.node.code ?? '—'}</td>
							<td class="px-3 py-2.5 text-right tabular-nums">
								{row.node.sortOrder ?? '—'}
							</td>
							<td class="px-3 py-2.5">{row.node.createdAt ?? '—'}</td>
							<td class="px-3 py-2.5 text-right whitespace-nowrap">
								<div class="flex justify-end gap-1">
									<Button
										variant="ghost"
										size="icon-sm"
										aria-label={tc('actions.create')}
										onclick={() => openCreate(String(row.node.id ?? ''))}
									>
										<AppIcon name="plus" size={14} />
									</Button>
									<Button
										variant="ghost"
										size="icon-sm"
										aria-label={tc('actions.edit')}
										onclick={() => openEdit(row.node)}
									>
										<AppIcon name="pencil" size={14} />
									</Button>
									<Button
										variant="ghost"
										size="icon-sm"
										class="text-destructive hover:text-destructive"
										aria-label={tc('actions.delete')}
										onclick={() => openDelete(row.node)}
									>
										<AppIcon name="trash-2" size={14} />
									</Button>
								</div>
							</td>
						</tr>
					{/each}
				{/if}
			</tbody>
		</table>
	</div>

	<DrawerForm
		bind:open={drawerOpen}
		title={editing
			? `${tc('actions.edit')} · ${t('routes.opm.orgUnit')}`
			: `${tc('actions.create')} · ${t('routes.opm.orgUnit')}`}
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
</div>

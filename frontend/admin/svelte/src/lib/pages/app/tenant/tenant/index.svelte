<script lang="ts">
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { makeUpdateMask, PaginationQuery } from '@go-wind/admin-core';
	import type {
		identityservicev1_Plan,
		identityservicev1_Tenant,
		identityservicev1_TenantUsage,
	} from '#api/generated/admin/service/v1/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import ListTable, { type TableColumn } from '#lib/components/crud/ListTable.svelte';
	import SearchForm, { type SearchField } from '#lib/components/crud/SearchForm.svelte';
	import DrawerForm, { type FormField } from '#lib/components/crud/DrawerForm.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import { apiClient } from '#api/client.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';

	type Row = Record<string, unknown>;
	const tc = (key: string) => t(key, undefined, { ns: 'common' });
	const tk = (key: string) => t(`pages.tenant.${key}`);

	const TENANT_TYPES = ['TRIAL', 'PAID', 'INTERNAL', 'PARTNER', 'CUSTOM'];
	const AUDIT_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'];
	const TENANT_STATUSES = ['ON', 'OFF', 'EXPIRED', 'FREEZE'];

	function localized(prefix: string, value: unknown): string {
		if (!value) return '-';
		const key = `pages.tenant.${prefix}.${String(value)}`;
		const result = t(key);
		return result === key ? String(value) : result;
	}

	function formatDateTime(value: unknown): string {
		if (!value) return '-';
		const d = new Date(String(value));
		return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString();
	}

	function toProtoDate(value: unknown): string | undefined {
		const text = String(value ?? '').trim();
		if (!text) return undefined;
		if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return `${text}T00:00:00Z`;
		return text;
	}

	let trashMode = $state(false);
	let searchValues = $state<Record<string, string>>({
		name: '',
		code: '',
		type: '',
		auditStatus: '',
		status: '',
	});
	let rows = $state<Row[]>([]);
	let total = $state(0);
	let page = $state(1);
	let pageSize = $state(10);
	let loading = $state(false);
	let loadError = $state<string | null>(null);

	let plans = $state<identityservicev1_Plan[]>([]);
	let drawerOpen = $state(false);
	let editing = $state<identityservicev1_Tenant | null>(null);
	let saving = $state(false);
	let usage = $state<identityservicev1_TenantUsage | null>(null);
	let usageLoading = $state(false);

	let confirmOpen = $state(false);
	let confirmAction = $state<'delete' | 'restore' | 'purge' | 'cleanup'>('delete');
	let confirmTarget = $state<Row | null>(null);
	let confirming = $state(false);

	const searchFields = $derived<SearchField[]>([
		{ name: 'name', label: tk('name') },
		{ name: 'code', label: tk('code') },
		{
			name: 'type',
			label: tk('tenantType'),
			type: 'select',
			options: TENANT_TYPES.map((value) => ({
				label: localized('type', value),
				value,
			})),
		},
		{
			name: 'auditStatus',
			label: tk('auditStatus'),
			type: 'select',
			options: AUDIT_STATUSES.map((value) => ({
				label: localized('audit', value),
				value,
			})),
		},
		{
			name: 'status',
			label: tk('status'),
			type: 'select',
			options: TENANT_STATUSES.map((value) => ({
				label: localized('tenantStatus', value),
				value,
			})),
		},
	]);

	const columns = $derived<TableColumn[]>([
		{ key: 'name', label: tk('name') },
		{ key: 'code', label: tk('code') },
		{ key: 'adminUserName', label: tk('adminUserName') },
		{ key: 'type', label: tk('tenantType'), formatter: (row) => localized('type', row.type) },
		{
			key: 'auditStatus',
			label: tk('auditStatus'),
			formatter: (row) => localized('audit', row.auditStatus),
		},
		{
			key: 'status',
			label: tk('status'),
			formatter: (row) => localized('tenantStatus', row.status),
		},
		{ key: 'memberCount', label: tk('memberCount'), align: 'right' },
		{ key: 'remark', label: tk('remark') },
		{ key: 'createdAt', label: tk('createdAt'), formatter: (row) => formatDateTime(row.createdAt) },
	]);

	const planOptions = $derived(
		plans
			.filter((plan) => plan.id)
			.map((plan) => ({ label: plan.name || String(plan.id), value: String(plan.id) })),
	);

	const fields = $derived<FormField[]>([
		{ name: 'name', label: tk('name'), type: 'text', required: true },
		{ name: 'code', label: tk('code'), type: 'text', required: true },
		{
			name: 'type',
			label: tk('tenantType'),
			type: 'select',
			required: true,
			options: TENANT_TYPES.map((value) => ({ label: localized('type', value), value })),
		},
		{
			name: 'auditStatus',
			label: tk('auditStatus'),
			type: 'select',
			required: true,
			options: AUDIT_STATUSES.map((value) => ({ label: localized('audit', value), value })),
		},
		{
			name: 'status',
			label: tk('status'),
			type: 'select',
			required: true,
			options: TENANT_STATUSES.map((value) => ({
				label: localized('tenantStatus', value),
				value,
			})),
		},
		{ name: 'planId', label: tk('subscriptionPlan'), type: 'select', options: planOptions },
		{ name: 'expiredAt', label: tk('expiredAt'), type: 'date' },
		{ name: 'remark', label: tk('remark'), type: 'textarea' },
		...(editing
			? []
			: ([
					{ name: 'adminUserName', label: tk('adminUserName'), type: 'text', required: true },
					{ name: 'password', label: tk('adminPassword'), type: 'text', required: true },
					{
						name: 'passwordConfirm',
						label: tk('adminPasswordConfirm'),
						type: 'text',
						required: true,
					},
					{ name: 'adminMobile', label: tk('adminMobile'), type: 'text' },
					{ name: 'adminEmail', label: tk('adminEmail'), type: 'text' },
				] as FormField[])),
	]);

	const initial = $derived.by(() => {
		if (editing) {
			return {
				name: editing.name ?? '',
				code: editing.code ?? '',
				type: editing.type ?? 'PAID',
				auditStatus: editing.auditStatus ?? 'APPROVED',
				status: editing.status ?? 'ON',
				planId: editing.planId ?? '',
				expiredAt: editing.expiredAt ? String(editing.expiredAt).slice(0, 10) : '',
				remark: editing.remark ?? '',
			};
		}
		return {
			type: 'PAID',
			auditStatus: 'APPROVED',
			status: 'ON',
			planId: '',
			expiredAt: '',
			remark: '',
			adminUserName: '',
			password: '',
			passwordConfirm: '',
			adminMobile: '',
			adminEmail: '',
		};
	});

	async function loadPlans(): Promise<void> {
		try {
			const resp = await apiClient.planService.List({ page: 1, pageSize: 200 } as never);
			plans = (resp.items ?? []) as identityservicev1_Plan[];
		} catch (error) {
			console.error('[Tenant] load plans failed:', error);
		}
	}

	async function load(): Promise<void> {
		loading = true;
		loadError = null;
		try {
			const formValues: Record<string, string> = {};
			for (const key of Object.keys(searchValues)) {
				const value = searchValues[key];
				if (value) formValues[key] = value;
			}
			const query = new PaginationQuery({
				paging: { page, pageSize },
				formValues,
				orderBy: ['-created_at'],
			});
			const resp = trashMode
				? await apiClient.tenantService.ListDeletedTenants(query.toRawParams() as never)
				: await apiClient.tenantService.List(query.toRawParams() as never);
			rows = (resp.items ?? []) as Row[];
			total = Number(resp.total ?? 0);
		} catch (error) {
			console.error('[Tenant] list failed:', error);
			loadError = getErrorMsg(error);
			toast.error(loadError);
		} finally {
			loading = false;
		}
	}

	async function loadUsage(id: string): Promise<void> {
		usage = null;
		usageLoading = true;
		try {
			usage = await apiClient.tenantService.GetUsage({ id });
		} catch (error) {
			console.error('[Tenant] load usage failed:', error);
		} finally {
			usageLoading = false;
		}
	}

	function openCreate(): void {
		editing = null;
		usage = null;
		drawerOpen = true;
	}

	function openEdit(row: Row): void {
		editing = row as identityservicev1_Tenant;
		usage = null;
		drawerOpen = true;
		if (row.id) void loadUsage(String(row.id));
	}

	function askConfirm(action: 'delete' | 'restore' | 'purge' | 'cleanup', row: Row): void {
		confirmAction = action;
		confirmTarget = row;
		confirmOpen = true;
	}

	async function handleSubmit(values: Record<string, unknown>): Promise<void> {
		saving = true;
		try {
			if (editing?.id) {
				const payload: Record<string, unknown> = {
					name: String(values.name ?? ''),
					code: String(values.code ?? ''),
					type: values.type as never,
					auditStatus: values.auditStatus as never,
					status: values.status as never,
					planId: values.planId ? String(values.planId) : '',
					remark: String(values.remark ?? ''),
				};
				const expiredAt = toProtoDate(values.expiredAt);
				if (expiredAt) payload.expiredAt = expiredAt;
				await apiClient.tenantService.Update({
					id: String(editing.id),
					data: payload as never,
					updateMask: makeUpdateMask(Object.keys(payload)),
				} as never);
				toast.success(tk('updateSuccess'));
			} else {
				const password = String(values.password ?? '');
				if (password !== String(values.passwordConfirm ?? '')) {
					throw new Error(tk('passwordMismatch'));
				}
				const exists = await apiClient.tenantService.TenantExists({
					code: String(values.code ?? ''),
					name: String(values.name ?? ''),
				});
				if (exists.exist) throw new Error(tk('tenant_code_exists'));
				const tenant: Record<string, unknown> = {
					name: String(values.name ?? ''),
					code: String(values.code ?? ''),
					type: values.type as never,
					auditStatus: values.auditStatus as never,
					status: values.status as never,
					planId: values.planId ? String(values.planId) : undefined,
					remark: String(values.remark ?? ''),
				};
				const expiredAt = toProtoDate(values.expiredAt);
				if (expiredAt) tenant.expiredAt = expiredAt;
				await apiClient.tenantService.CreateTenantWithAdminUser({
					tenant: tenant as never,
					user: {
						username: String(values.adminUserName ?? ''),
						mobile: String(values.adminMobile ?? ''),
						email: String(values.adminEmail ?? ''),
					} as never,
					password,
				} as never);
				toast.success(tk('createSuccess'));
			}
			drawerOpen = false;
			editing = null;
			await load();
		} finally {
			saving = false;
		}
	}

	async function runConfirm(): Promise<void> {
		if (!confirmTarget?.id || confirming) return;
		confirming = true;
		const id = String(confirmTarget.id);
		try {
			if (confirmAction === 'delete') {
				await apiClient.tenantService.Delete({ id });
				toast.success(tk('deleteSuccess'));
			} else if (confirmAction === 'restore') {
				await apiClient.tenantService.RestoreTenant({ id });
				toast.success(tk('restoreSuccess'));
			} else if (confirmAction === 'purge') {
				await apiClient.tenantService.PurgeTenant({ id });
				toast.success(tk('purgeSuccess'));
			} else {
				await apiClient.tenantService.CleanupData({ id });
				toast.success(tk('cleanupSuccess'));
				drawerOpen = false;
				editing = null;
			}
			confirmOpen = false;
			confirmTarget = null;
			await load();
		} catch (error) {
			console.error('[Tenant] action failed:', error);
			toast.error(getErrorMsg(error) || tk(confirmAction === 'cleanup' ? 'cleanupFailed' : 'deleteFailed'));
		} finally {
			confirming = false;
		}
	}

	const confirmMeta = $derived.by(() => {
		const name = String(confirmTarget?.name ?? '');
		if (confirmAction === 'restore') {
			return {
				title: tk('restore'),
				description: tk('restoreConfirm').replace('{moduleName}', name),
				confirmText: tk('restore'),
			};
		}
		if (confirmAction === 'purge') {
			return {
				title: tk('purgeConfirmTitle'),
				description: `${name} · ${tk('purgeConfirmDesc')}`,
				confirmText: tk('purge'),
			};
		}
		if (confirmAction === 'cleanup') {
			return {
				title: tk('cleanupConfirmTitle'),
				description: tk('cleanupConfirmDesc'),
				confirmText: tk('cleanupData'),
			};
		}
		return {
			title: tk('deleteConfirmTitle'),
			description: tk('deleteConfirmDesc').replace('{{name}}', name).replace('{name}', name),
			confirmText: tc('actions.delete'),
		};
	});

	const quotaItems = $derived.by(() => {
		const u = usage;
		if (!u) return [];
		return (u.quotas ?? []).map((quota, index) => {
			const quotaType = String(quota.quotaType ?? '');
			const limit = Number(quota.quotaValue ?? 0);
			const current =
				quotaType === 'USER_LIMIT'
					? Number(u.userCount ?? 0)
					: quotaType === 'STORAGE'
						? Number(u.storageUsedBytes ?? 0)
						: quotaType === 'API_CALL'
							? Number(u.apiCallCount ?? 0)
							: 0;
			const label =
				quotaType === 'USER_LIMIT'
					? tk('usageUserCount')
					: quotaType === 'STORAGE'
						? tk('usageStorage')
						: quotaType === 'API_CALL'
							? tk('usageApiCalls')
							: quotaType;
			return {
				key: `${quotaType}-${index}`,
				label,
				limit,
				current,
				pct: limit > 0 ? Math.min(100, (current / limit) * 100) : 0,
			};
		});
	});

	onMount(() => {
		void loadPlans();
		void load();
	});
</script>

{#snippet usageExtra(_values: Record<string, unknown>)}
	<div class="border-t pt-4">
		<div class="mb-2 text-xs font-medium text-gowind-secondary">{tk('usageSection')}</div>
		{#if usageLoading}
			<div class="text-xs text-gowind-secondary">{tc('crud.loading')}</div>
		{:else if usage}
			<div class="grid gap-2 text-xs sm:grid-cols-2">
				<div class="rounded-md border px-3 py-2">
					<span class="text-gowind-secondary">{tk('usageUserCount')}: </span>
					<span class="font-medium">{usage.userCount ?? 0}</span>
				</div>
				<div class="rounded-md border px-3 py-2">
					<span class="text-gowind-secondary">{tk('usageStorage')}: </span>
					<span class="font-medium">{usage.storageUsedBytes ?? 0} bytes</span>
				</div>
				<div class="rounded-md border px-3 py-2">
					<span class="text-gowind-secondary">{tk('usageApiCalls')}: </span>
					<span class="font-medium">{usage.apiCallCount ?? 0}</span>
				</div>
				<div class="rounded-md border px-3 py-2">
					<span class="text-gowind-secondary">{tk('usagePlan')}: </span>
					<span class="font-medium">{usage.planName || tk('usageNoPlan')}</span>
				</div>
			</div>
			{#if quotaItems.length > 0}
				<div class="mt-3 flex flex-col gap-2">
					{#each quotaItems as item (item.key)}
						<div>
							<div class="mb-1 flex justify-between text-xs">
								<span>{item.label}</span>
								<span class="text-gowind-secondary">{item.current} / {item.limit}</span>
							</div>
							<div class="h-1.5 overflow-hidden rounded-full bg-muted">
								<div class="h-full rounded-full bg-primary" style="width: {item.pct}%"></div>
							</div>
						</div>
					{/each}
				</div>
			{/if}
			<div class="mt-4">
				<Button
					size="sm"
					variant="destructive"
					onclick={() => editing && askConfirm('cleanup', editing as unknown as Row)}
				>
					{tk('cleanupData')}
				</Button>
			</div>
		{:else}
			<div class="text-xs text-gowind-secondary">{tk('usageNoPlan')}</div>
		{/if}
	</div>
{/snippet}

{#snippet rowActions(row: Row)}
	<div class="flex justify-end gap-1">
		{#if trashMode}
			<Button size="sm" variant="outline" onclick={() => askConfirm('restore', row)}>
				{tk('restore')}
			</Button>
			<Button size="sm" variant="ghost" class="text-destructive hover:text-destructive" onclick={() => askConfirm('purge', row)}>
				{tk('purge')}
			</Button>
		{:else}
			<Button variant="ghost" size="icon-sm" aria-label={tc('actions.edit')} onclick={() => openEdit(row)}>
				<AppIcon name="pencil" size={14} />
			</Button>
			<Button
				variant="ghost"
				size="icon-sm"
				class="text-destructive hover:text-destructive"
				aria-label={tc('actions.delete')}
				onclick={() => askConfirm('delete', row)}
			>
				<AppIcon name="trash-2" size={14} />
			</Button>
		{/if}
	</div>
{/snippet}

<div class="flex flex-col gap-4">
	<div class="rounded-xl border bg-card p-5 shadow-card">
		<SearchForm
			fields={searchFields}
			bind:values={searchValues}
			{loading}
			onSearch={() => {
				page = 1;
				void load();
			}}
			onReset={() => {
				searchValues = { name: '', code: '', type: '', auditStatus: '', status: '' };
				page = 1;
				void load();
			}}
		/>
	</div>

	<div class="flex items-center justify-between gap-2">
		<h1 class="text-lg font-semibold tracking-tight text-gowind-primary">
			{trashMode ? tk('trash') : t('routes.tenant.member')}
		</h1>
		<div class="flex items-center gap-2">
			<Button
				variant="outline"
				size="sm"
				onclick={() => {
					trashMode = !trashMode;
					page = 1;
					void load();
				}}
				disabled={loading}
			>
				<AppIcon name="trash-2" size={14} />
				{trashMode ? tk('activeTenants') : tk('trash')}
			</Button>
			{#if !trashMode}
				<Button onclick={openCreate} disabled={loading}>
					<AppIcon name="plus" size={15} />
					{tc('actions.create')}
				</Button>
			{/if}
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
	/>

	<DrawerForm
		bind:open={drawerOpen}
		title={editing
			? `${tc('actions.edit')} · ${tk('moduleName')}`
			: `${tc('actions.create')} · ${tk('moduleName')}`}
		{fields}
		{initial}
		loading={saving}
		onSubmit={handleSubmit}
		extra={editing ? usageExtra : undefined}
		onClosed={() => {
			usage = null;
			editing = null;
		}}
	/>

	<ConfirmDialog
		bind:open={confirmOpen}
		title={confirmMeta.title}
		description={confirmMeta.description}
		confirmText={confirmMeta.confirmText}
		loading={confirming}
		onConfirm={runConfirm}
	/>
</div>

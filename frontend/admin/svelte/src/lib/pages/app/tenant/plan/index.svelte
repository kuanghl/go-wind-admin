<script lang="ts">
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { makeUpdateMask, PaginationQuery } from '@go-wind/admin-core';
	import type {
		identityservicev1_Plan,
		identityservicev1_PlanModule,
		identityservicev1_PlanQuota,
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
	const tp = (key: string) => t(`pages.plan.${key}`);

	const PLAN_VERSIONS = ['FREE', 'STANDARD', 'ENTERPRISE'];
	const EXPIRY_POLICIES = ['READONLY', 'BLOCK_LOGIN', 'FREEZE'];
	const QUOTA_TYPES = [
		'USER_LIMIT',
		'STORAGE',
		'API_CALL',
		'AI_TOKENS',
		'TEMPLATE_COUNT',
		'WORKFLOW_INSTANCE',
	];
	const MODULE_KEYS = [
		'DASHBOARD',
		'OPM',
		'SYSTEM',
		'DICT',
		'TENANT',
		'PERMISSION',
		'LOG',
		'INTERNAL_MESSAGE',
		'FILE',
		'TASK',
	];

	function localized(prefix: string, value: unknown): string {
		if (!value) return '-';
		const key = `pages.plan.${prefix}.${String(value)}`;
		const result = t(key);
		return result === key ? String(value) : result;
	}

	function formatDateTime(value: unknown): string {
		if (!value) return '-';
		const d = new Date(String(value));
		return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString();
	}

	// ---------- 套餐目录（左侧） ----------
	let searchValues = $state<Record<string, string>>({ name: '' });
	let plans = $state<Row[]>([]);
	let total = $state(0);
	let page = $state(1);
	let pageSize = $state(10);
	let loading = $state(false);
	let loadError = $state<string | null>(null);
	let selectedPlanId = $state('');
	let editingPlan = $state<identityservicev1_Plan | null>(null);
	let editingModules = $state<identityservicev1_PlanModule[]>([]);
	let planDrawerOpen = $state(false);
	let planSaving = $state(false);

	const planSearchFields = $derived<SearchField[]>([{ name: 'name', label: tp('name') }]);
	const planColumns = $derived<TableColumn[]>([
		{ key: 'name', label: tp('name') },
		{ key: 'version', label: tp('versionLabel'), formatter: (row) => localized('version', row.version) },
		{
			key: 'expiryPolicy',
			label: tp('expiryPolicyLabel'),
			formatter: (row) => localized('expiryPolicy', row.expiryPolicy),
		},
		{ key: 'dataRetentionDays', label: tp('dataRetentionDays'), align: 'right' },
		{ key: 'description', label: tp('description') },
	]);

	const planFields = $derived<FormField[]>([
		{ name: 'name', label: tp('name'), type: 'text', required: true },
		{
			name: 'version',
			label: tp('versionLabel'),
			type: 'select',
			required: true,
			options: PLAN_VERSIONS.map((value) => ({ label: localized('version', value), value })),
		},
		{
			name: 'expiryPolicy',
			label: tp('expiryPolicyLabel'),
			type: 'select',
			required: true,
			options: EXPIRY_POLICIES.map((value) => ({
				label: localized('expiryPolicy', value),
				value,
			})),
		},
		{ name: 'dataRetentionDays', label: tp('dataRetentionDays'), type: 'number' },
		{ name: 'description', label: tp('description'), type: 'textarea' },
		{ name: 'remark', label: tp('remark'), type: 'textarea' },
	]);

	const planInitial = $derived.by(() => {
		if (editingPlan) {
			return {
				name: editingPlan.name ?? '',
				version: editingPlan.version ?? 'FREE',
				expiryPolicy: editingPlan.expiryPolicy ?? 'READONLY',
				dataRetentionDays: editingPlan.dataRetentionDays ?? 0,
				description: editingPlan.description ?? '',
				remark: editingPlan.remark ?? '',
				moduleWhitelist: editingModules
					.map((item) => String(item.module ?? ''))
					.filter((item) => item && item !== 'undefined'),
			};
		}
		return {
			version: 'FREE',
			expiryPolicy: 'READONLY',
			dataRetentionDays: 30,
			moduleWhitelist: [] as string[],
		};
	});

	// ---------- 配额（右侧） ----------
	let quotaSearchValues = $state<Record<string, string>>({ quotaType: '' });
	let quotas = $state<Row[]>([]);
	let quotaTotal = $state(0);
	let quotaPage = $state(1);
	let quotaPageSize = $state(10);
	let quotaLoading = $state(false);
	let quotaError = $state<string | null>(null);
	let quotaDrawerOpen = $state(false);
	let editingQuota = $state<identityservicev1_PlanQuota | null>(null);
	let quotaSaving = $state(false);

	const quotaColumns = $derived<TableColumn[]>([
		{
			key: 'quotaType',
			label: tp('quotaTypeLabel'),
			formatter: (row) => localized('quotaType', row.quotaType),
		},
		{ key: 'quotaValue', label: tp('quotaValue'), align: 'right' },
		{ key: 'createdAt', label: tp('createdAt'), formatter: (row) => formatDateTime(row.createdAt) },
	]);
	const quotaFields = $derived<FormField[]>([
		{ name: 'quotaType', label: tp('quotaTypeLabel'), type: 'select', required: true, options: QUOTA_TYPES.map((value) => ({ label: localized('quotaType', value), value })) },
		{ name: 'quotaValue', label: tp('quotaValue'), type: 'number' },
	]);
	const quotaInitial = $derived(
		editingQuota
			? {
					quotaType: editingQuota.quotaType ?? '',
					quotaValue: Number(editingQuota.quotaValue ?? 0),
				}
			: { quotaType: '', quotaValue: 0 },
	);

	let confirmOpen = $state(false);
	let confirmTarget = $state<Row | null>(null);
	let confirming = $state(false);
	let confirmKind = $state<'plan' | 'quota'>('plan');

	async function loadPlans(): Promise<void> {
		loading = true;
		loadError = null;
		try {
			const formValues = searchValues.name ? { name: searchValues.name } : {};
			const query = new PaginationQuery({ paging: { page, pageSize }, formValues, orderBy: ['-created_at'] });
			const resp = await apiClient.planService.List(query.toRawParams() as never);
			plans = (resp.items ?? []) as Row[];
			total = Number(resp.total ?? 0);
			if (selectedPlanId && !plans.some((row) => String(row.id) === selectedPlanId)) {
				selectedPlanId = '';
			}
		} catch (error) {
			console.error('[Plan] list plans failed:', error);
			loadError = getErrorMsg(error);
			toast.error(loadError);
		} finally {
			loading = false;
		}
	}

	async function loadPlanModules(planId: string): Promise<identityservicev1_PlanModule[]> {
		try {
			const query = new PaginationQuery({
				paging: { page: 1, pageSize: 999 },
				formValues: { plan_id: planId },
			});
			const resp = await apiClient.planModuleService.List(query.toRawParams() as never);
			return (resp.items ?? []) as identityservicev1_PlanModule[];
		} catch (error) {
			console.error('[Plan] load plan modules failed:', error);
			toast.error(getErrorMsg(error));
			return [];
		}
	}

	async function openPlanCreate(): Promise<void> {
		editingPlan = null;
		editingModules = [];
		planDrawerOpen = true;
	}

	async function openPlanEdit(row: Row): Promise<void> {
		const plan = row as identityservicev1_Plan;
		editingPlan = plan;
		editingModules = plan.id ? await loadPlanModules(String(plan.id)) : [];
		planDrawerOpen = true;
	}

	async function handlePlanSubmit(values: Record<string, unknown>): Promise<void> {
		planSaving = true;
		try {
			const payload: Record<string, unknown> = {
				name: String(values.name ?? ''),
				version: values.version as never,
				expiryPolicy: values.expiryPolicy as never,
				description: String(values.description ?? ''),
				remark: String(values.remark ?? ''),
			};
			if (values.dataRetentionDays !== '' && values.dataRetentionDays !== undefined) {
				payload.dataRetentionDays = Number(values.dataRetentionDays);
			}
			const selected = Array.isArray(values.moduleWhitelist)
				? (values.moduleWhitelist as unknown[]).map((m) => String(m))
				: [];
			if (editingPlan?.id) {
				const planId = String(editingPlan.id);
				await apiClient.planService.Update({
					id: planId,
					data: payload as never,
					updateMask: makeUpdateMask(Object.keys(payload)),
				} as never);
				const existingModules = editingModules
					.map((item) => String(item.module ?? ''))
					.filter(Boolean);
				for (const mod of selected.filter((m) => !existingModules.includes(m))) {
					await apiClient.planModuleService.Create({
						data: { planId, module: mod } as never,
					} as never);
				}
				for (const mod of existingModules.filter((m) => !selected.includes(m))) {
					const item = editingModules.find((entry) => String(entry.module ?? '') === mod);
					if (item?.id) await apiClient.planModuleService.Delete({ id: String(item.id) });
				}
				toast.success(tp('updateSuccess'));
			} else {
				await apiClient.planService.Create({ data: payload as never });
				toast.success(tp('createSuccess'));
			}
			planDrawerOpen = false;
			editingPlan = null;
			editingModules = [];
			await loadPlans();
		} finally {
			planSaving = false;
		}
	}

	async function loadQuotas(): Promise<void> {
		if (!selectedPlanId) {
			quotas = [];
			quotaTotal = 0;
			return;
		}
		quotaLoading = true;
		quotaError = null;
		try {
			const formValues: Record<string, string> = { plan_id: selectedPlanId };
			if (quotaSearchValues.quotaType) formValues.quotaType = quotaSearchValues.quotaType;
			const query = new PaginationQuery({
				paging: { page: quotaPage, pageSize: quotaPageSize },
				formValues,
				orderBy: ['-created_at'],
			});
			const resp = await apiClient.planQuotaService.List(query.toRawParams() as never);
			quotas = (resp.items ?? []) as Row[];
			quotaTotal = Number(resp.total ?? 0);
		} catch (error) {
			console.error('[Plan] list quotas failed:', error);
			quotaError = getErrorMsg(error);
			toast.error(quotaError);
		} finally {
			quotaLoading = false;
		}
	}

	function selectPlan(row: Row): void {
		const id = String(row.id ?? '');
		if (id === selectedPlanId) return;
		selectedPlanId = id;
		quotaPage = 1;
		void loadQuotas();
	}

	function openQuotaCreate(): void {
		if (!selectedPlanId) return;
		editingQuota = null;
		quotaDrawerOpen = true;
	}

	function openQuotaEdit(row: Row): void {
		editingQuota = row as identityservicev1_PlanQuota;
		quotaDrawerOpen = true;
	}

	async function handleQuotaSubmit(values: Record<string, unknown>): Promise<void> {
		if (!selectedPlanId) return;
		quotaSaving = true;
		try {
			const payload: Record<string, unknown> = {
				planId: selectedPlanId,
				quotaType: values.quotaType as never,
				quotaValue: String(
					values.quotaValue === '' || values.quotaValue === undefined
						? 0
						: Number(values.quotaValue),
				),
			};
			if (editingQuota?.id) {
				await apiClient.planQuotaService.Update({
					id: String(editingQuota.id),
					data: payload as never,
					updateMask: makeUpdateMask(Object.keys(payload)),
				} as never);
				toast.success(tp('updateSuccess'));
			} else {
				await apiClient.planQuotaService.Create({ data: payload as never });
				toast.success(tp('createSuccess'));
			}
			quotaDrawerOpen = false;
			editingQuota = null;
			await loadQuotas();
		} finally {
			quotaSaving = false;
		}
	}

	function askDelete(kind: 'plan' | 'quota', row: Row): void {
		confirmKind = kind;
		confirmTarget = row;
		confirmOpen = true;
	}

	async function runDelete(): Promise<void> {
		if (!confirmTarget?.id || confirming) return;
		confirming = true;
		try {
			if (confirmKind === 'plan') {
				await apiClient.planService.Delete({ id: String(confirmTarget.id) });
				if (String(confirmTarget.id) === selectedPlanId) selectedPlanId = '';
				await loadPlans();
				if (selectedPlanId) await loadQuotas();
			} else {
				await apiClient.planQuotaService.Delete({ id: String(confirmTarget.id) });
				await loadQuotas();
			}
			toast.success(tp('deleteSuccess'));
			confirmOpen = false;
			confirmTarget = null;
		} catch (error) {
			console.error('[Plan] delete failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			confirming = false;
		}
	}

	function toggleModule(values: Record<string, any>, mod: string): void {
		const current: string[] = Array.isArray(values.moduleWhitelist)
			? [...values.moduleWhitelist]
			: [];
		values.moduleWhitelist = current.includes(mod)
			? current.filter((item) => item !== mod)
			: [...current, mod];
	}

	onMount(() => {
		void loadPlans();
	});
</script>

{#snippet planExtra(values: Record<string, any>)}
	<div class="border-t pt-4">
		<div class="mb-2 text-xs font-medium text-gowind-secondary">{tp('moduleWhitelist')}</div>
		<div class="grid gap-1.5 rounded-md border p-2 sm:grid-cols-2">
			{#each MODULE_KEYS as mod (mod)}
				<label class="flex items-center gap-2 text-xs text-gowind-regular">
					<input
						type="checkbox"
						checked={Array.isArray(values.moduleWhitelist) && values.moduleWhitelist.includes(mod)}
						onchange={() => toggleModule(values, mod)}
					/>
					<span>{localized('module', mod)}</span>
				</label>
			{/each}
		</div>
		{#if !editingPlan}
			<div class="mt-2 text-xs text-gowind-secondary">{tp('moduleWhitelistPlaceholder')}</div>
		{/if}
	</div>
{/snippet}

{#snippet planActions(row: Row)}
	<div class="flex justify-end gap-0.5">
		<Button variant="ghost" size="icon-sm" aria-label={tc('actions.edit')} onclick={() => openPlanEdit(row)}>
			<AppIcon name="pencil" size={14} />
		</Button>
		<Button
			variant="ghost"
			size="icon-sm"
			class="text-destructive hover:text-destructive"
			aria-label={tc('actions.delete')}
			onclick={() => askDelete('plan', row)}
		>
			<AppIcon name="trash-2" size={14} />
		</Button>
	</div>
{/snippet}

{#snippet quotaActions(row: Row)}
	<div class="flex justify-end gap-0.5">
		<Button variant="ghost" size="icon-sm" aria-label={tc('actions.edit')} onclick={() => openQuotaEdit(row)}>
			<AppIcon name="pencil" size={14} />
		</Button>
		<Button
			variant="ghost"
			size="icon-sm"
			class="text-destructive hover:text-destructive"
			aria-label={tc('actions.delete')}
			onclick={() => askDelete('quota', row)}
		>
			<AppIcon name="trash-2" size={14} />
		</Button>
	</div>
{/snippet}

<div class="flex flex-col gap-4 lg:flex-row lg:items-start">
	<div class="flex min-w-0 flex-1 flex-col gap-3 lg:w-[45%] lg:flex-none">
		<div class="rounded-xl border bg-card p-4 shadow-card">
			<SearchForm
				fields={planSearchFields}
				bind:values={searchValues}
				loading={loading}
				onSearch={() => {
					page = 1;
					void loadPlans();
				}}
				onReset={() => {
					searchValues = { name: '' };
					page = 1;
					void loadPlans();
				}}
			/>
		</div>
		<div class="flex items-center justify-between">
			<h1 class="text-lg font-semibold tracking-tight text-gowind-primary">{tp('planList')}</h1>
			<Button size="sm" onclick={openPlanCreate} disabled={loading}>
				<AppIcon name="plus" size={14} />
				{tc('actions.create')}
			</Button>
		</div>
		<ListTable
			columns={planColumns}
			rows={plans}
			loading={loading}
			error={loadError}
			onRetry={() => void loadPlans()}
			total={total}
			page={page}
			pageSize={pageSize}
			activeRowKey={selectedPlanId}
			onRowClick={selectPlan}
			onPageChange={(next) => {
				page = next;
				void loadPlans();
			}}
			onPageSizeChange={(next) => {
				pageSize = next;
				page = 1;
				void loadPlans();
			}}
			actions={planActions}
		/>
	</div>

	<div class="flex min-w-0 flex-1 flex-col gap-3">
		{#if selectedPlanId}
			<div class="rounded-xl border bg-card p-4 shadow-card">
				<SearchForm
					fields={[
						{
							name: 'quotaType',
							label: tp('quotaTypeLabel'),
							type: 'select',
							options: QUOTA_TYPES.map((value) => ({
								label: localized('quotaType', value),
								value,
							})),
						},
					]}
					bind:values={quotaSearchValues}
					loading={quotaLoading}
					onSearch={() => {
						quotaPage = 1;
						void loadQuotas();
					}}
					onReset={() => {
						quotaSearchValues = { quotaType: '' };
						quotaPage = 1;
						void loadQuotas();
					}}
				/>
			</div>
			<div class="flex items-center justify-between">
				<h2 class="text-lg font-semibold tracking-tight text-gowind-primary">{tp('quotaName')}</h2>
				<Button size="sm" onclick={openQuotaCreate} disabled={quotaLoading}>
					<AppIcon name="plus" size={14} />
					{tc('actions.create')}
				</Button>
			</div>
			<ListTable
				columns={quotaColumns}
				rows={quotas}
				loading={quotaLoading}
				error={quotaError}
				onRetry={() => void loadQuotas()}
				total={quotaTotal}
				page={quotaPage}
				pageSize={quotaPageSize}
				onPageChange={(next) => {
					quotaPage = next;
					void loadQuotas();
				}}
				onPageSizeChange={(next) => {
					quotaPageSize = next;
					quotaPage = 1;
					void loadQuotas();
				}}
				actions={quotaActions}
			/>
		{:else}
			<div class="flex min-h-[280px] items-center justify-center rounded-xl border bg-card text-sm text-gowind-secondary shadow-card">
				{tp('selectPlanFirst')}
			</div>
		{/if}
	</div>
</div>

<DrawerForm
	bind:open={planDrawerOpen}
	title={editingPlan
		? `${tc('actions.edit')} · ${tp('moduleName')}`
		: `${tc('actions.create')} · ${tp('moduleName')}`}
	fields={planFields}
	initial={planInitial}
	loading={planSaving}
	onSubmit={handlePlanSubmit}
	extra={planExtra}
	onClosed={() => {
		editingPlan = null;
		editingModules = [];
	}}
/>

<DrawerForm
	bind:open={quotaDrawerOpen}
	title={editingQuota
		? `${tc('actions.edit')} · ${tp('quotaName')}`
		: `${tc('actions.create')} · ${tp('quotaName')}`}
	fields={quotaFields}
	initial={quotaInitial}
	loading={quotaSaving}
	onSubmit={handleQuotaSubmit}
	onClosed={() => {
		editingQuota = null;
	}}
/>

<ConfirmDialog
	bind:open={confirmOpen}
	title={tc('actions.deleteConfirm')}
	description={confirmKind === 'plan' ? tp('deleteConfirmDesc') : String(confirmTarget?.quotaType ?? '')}
	confirmText={tc('actions.delete')}
	loading={confirming}
	onConfirm={runDelete}
/>

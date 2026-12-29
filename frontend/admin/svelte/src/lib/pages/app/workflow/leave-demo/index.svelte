<script lang="ts">
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { PaginationQuery } from '@go-wind/admin-core';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import ListTable, { type TableColumn } from '#lib/components/crud/ListTable.svelte';
	import SearchForm, { type SearchField } from '#lib/components/crud/SearchForm.svelte';
	import DrawerForm, { type FormField } from '#lib/components/crud/DrawerForm.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import { apiClient } from '#api/client.js';
	import { auth } from '#lib/core/auth.svelte.js';
	import { tenantState } from '#lib/core/tenant.svelte.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';

	type Row = Record<string, unknown>;
	type LeaveStatus = 'APPROVED' | 'PENDING' | 'REJECTED' | 'WITHDRAWN';
	const tc = (key: string) => t(key, undefined, { ns: 'common' });
	const tk = (key: string) => t(`pages.leave_demo.${key}`);
	const LEAVE_TYPES = ['PERSONAL', 'ANNUAL', 'SICK', 'COMPENSATORY'] as const;
	const LEAVE_STATUSES: LeaveStatus[] = ['PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN'];

	const platformScope = $derived(
		!tenantState.tenantId && !(auth.userInfo?.tenantId && auth.userInfo.tenantId !== '0'),
	);

	let searchValues = $state<Record<string, string>>({
		applicantName: '',
		leaveType: '',
		status: '',
	});
	let rows = $state<Row[]>([]);
	let total = $state(0);
	let page = $state(1);
	let pageSize = $state(10);
	let loading = $state(false);
	let loadError = $state<string | null>(null);
	let drawerOpen = $state(false);
	let saving = $state(false);

	let withdrawOpen = $state(false);
	let withdrawTarget = $state<Row | null>(null);
	let withdrawing = $state(false);
	let deleteOpen = $state(false);
	let deleteTarget = $state<Row | null>(null);
	let deleting = $state(false);

	function localized(key: string, fallback: string): string {
		const result = tk(key);
		return result === `pages.leave_demo.${key}` ? fallback : result;
	}

	const leaveTypeText = (value: unknown) =>
		value ? localized(`leaveType.${String(value)}`, String(value)) : '-';
	const statusText = (value: unknown) =>
		value ? localized(`status.${String(value)}`, String(value)) : '-';

	function formatDate(value: unknown): string {
		if (!value) return '-';
		const date = new Date(String(value));
		return Number.isNaN(date.getTime()) ? String(value) : date.toISOString().slice(0, 10);
	}

	function formatDateTime(value: unknown): string {
		if (!value) return '-';
		const date = new Date(String(value));
		return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
	}

	function dateRangeText(row: Row): string {
		if (!row.startDate || !row.endDate) return '-';
		return `${formatDate(row.startDate)} ~ ${formatDate(row.endDate)}`;
	}

	const searchFields = $derived<SearchField[]>([
		{ name: 'applicantName', label: tk('applicant') },
		{
			name: 'leaveType',
			label: tk('leaveTypeLabel'),
			type: 'select',
			options: LEAVE_TYPES.map((value) => ({
				label: localized(`leaveType.${value}`, value),
				value,
			})),
		},
		{
			name: 'status',
			label: tk('statusLabel'),
			type: 'select',
			options: LEAVE_STATUSES.map((value) => ({
				label: localized(`status.${value}`, value),
				value,
			})),
		},
	]);

	const columns = $derived<TableColumn[]>([
		{ key: 'applicantName', label: tk('applicant') },
		{
			key: 'leaveType',
			label: tk('leaveTypeLabel'),
			formatter: (row) => leaveTypeText(row.leaveType),
		},
		{ key: 'startDate', label: tk('dateRange'), formatter: dateRangeText },
		{ key: 'days', label: tk('days'), align: 'right' },
		{ key: 'reason', label: tk('reason') },
		{ key: 'status', label: tk('statusLabel'), formatter: (row) => statusText(row.status) },
		{ key: 'instanceId', label: tk('instanceId') },
		{ key: 'createdAt', label: tk('createdAt'), formatter: (row) => formatDateTime(row.createdAt) },
	]);

	const fields = $derived<FormField[]>([
		{
			name: 'leaveType',
			label: tk('leaveTypeLabel'),
			type: 'select',
			required: true,
			options: LEAVE_TYPES.map((value) => ({
				label: localized(`leaveType.${value}`, value),
				value,
			})),
		},
		{ name: 'startDate', label: tk('startDate'), type: 'date', required: true },
		{ name: 'endDate', label: tk('endDate'), type: 'date', required: true },
		{ name: 'reason', label: tk('reason'), type: 'textarea', required: true },
	]);

	const initial = { leaveType: 'ANNUAL', startDate: '', endDate: '', reason: '' };

	function normalizeDate(value: unknown): string {
		const text = String(value ?? '').trim();
		return /^\d{4}-\d{2}-\d{2}$/.test(text) ? `${text}T00:00:00Z` : text;
	}

	function daysPreview(values: Record<string, unknown>): string {
		const start = normalizeDate(values.startDate);
		const end = normalizeDate(values.endDate);
		if (!start || !end) return '-';
		const startMs = Date.parse(start);
		const endMs = Date.parse(end);
		if (Number.isNaN(startMs) || Number.isNaN(endMs)) return '-';
		const days = Math.floor((endMs - startMs) / 86400000) + 1;
		if (days <= 0) return '-';
		return tk('daysValue').replace('{days}', String(days));
	}

	async function load(): Promise<void> {
		if (platformScope) {
			rows = [];
			total = 0;
			return;
		}
		loading = true;
		loadError = null;
		try {
			const formValues: Record<string, string> = {};
			if (searchValues.applicantName) formValues.applicantName = searchValues.applicantName;
			if (searchValues.leaveType) formValues.leaveType = searchValues.leaveType;
			if (searchValues.status) formValues.status = searchValues.status;
			const query = new PaginationQuery({
				paging: { page, pageSize },
				formValues,
				orderBy: ['-created_at'],
			});
			const resp = await apiClient.leaveRequestService.ListLeaveRequests(
				query.toRawParams() as never,
			);
			rows = (resp.items ?? []) as Row[];
			total = Number(resp.total ?? 0);
		} catch (error) {
			console.error('[LeaveDemo] list failed:', error);
			loadError = getErrorMsg(error) || tk('fetchFailed');
			toast.error(loadError);
		} finally {
			loading = false;
		}
	}

	async function handleSubmit(values: Record<string, unknown>): Promise<void> {
		saving = true;
		try {
			const resp = await apiClient.leaveRequestService.ApplyLeave({
				leaveType: values.leaveType as never,
				startDate: normalizeDate(values.startDate) as never,
				endDate: normalizeDate(values.endDate) as never,
				reason: String(values.reason ?? ''),
			} as never);
			toast.success(tk('applySuccess').replace('{id}', String(resp.instanceId ?? '')));
			drawerOpen = false;
			await load();
		} finally {
			saving = false;
		}
	}

	async function confirmWithdraw(): Promise<void> {
		if (!withdrawTarget?.id) return;
		withdrawing = true;
		try {
			await apiClient.leaveRequestService.WithdrawLeave({
				id: String(withdrawTarget.id),
			} as never);
			toast.success(tk('withdrawSuccess'));
			withdrawOpen = false;
			withdrawTarget = null;
			await load();
		} catch (error) {
			console.error('[LeaveDemo] withdraw failed:', error);
			toast.error(getErrorMsg(error) || tk('withdrawFailed'));
		} finally {
			withdrawing = false;
		}
	}

	async function confirmDelete(): Promise<void> {
		if (!deleteTarget?.id) return;
		deleting = true;
		try {
			await apiClient.leaveRequestService.DeleteLeaveRequest({
				id: String(deleteTarget.id),
			} as never);
			toast.success(tk('deleteSuccess'));
			deleteOpen = false;
			deleteTarget = null;
			await load();
		} catch (error) {
			console.error('[LeaveDemo] delete failed:', error);
			toast.error(getErrorMsg(error) || tk('deleteFailed'));
		} finally {
			deleting = false;
		}
	}

	onMount(() => {
		void load();
	});
</script>

{#snippet rowActions(row: Row)}
	<div class="flex justify-end gap-1">
		{#if row.status === 'PENDING'}
			<Button
				variant="ghost"
				size="sm"
				onclick={() => {
					withdrawTarget = row;
					withdrawOpen = true;
				}}
			>
				{tk('withdraw')}
			</Button>
		{/if}
		{#if row.status !== 'APPROVED'}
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

{#snippet daysExtra(values: Record<string, unknown>)}
	<div class="flex items-center justify-between rounded-md border border-dashed px-3 py-2 text-xs">
		<span class="text-gowind-secondary">{tk('daysPreview')}</span>
		<span class="font-medium text-gowind-regular">{daysPreview(values)}</span>
	</div>
{/snippet}

<div class="flex flex-col gap-4">
	{#if platformScope}
		<div class="rounded-xl border border-amber-400/50 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-700 dark:text-amber-300">
			{t('pages.workflow.platformScopeHint')}
		</div>
	{:else}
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
					searchValues = { applicantName: '', leaveType: '', status: '' };
					page = 1;
					void load();
				}}
			/>
		</div>
	{/if}

	<div class="flex items-center justify-between">
		<h1 class="text-lg font-semibold tracking-tight text-gowind-primary">{t('routes.workflow.leaveDemo')}</h1>
		{#if !platformScope}
			<Button onclick={() => (drawerOpen = true)}>
				<AppIcon name="plus" size={15} />
				{tk('apply')}
			</Button>
		{/if}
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
		title={tk('applyTitle')}
		{fields}
		{initial}
		loading={saving}
		submitLabel={tk('submit')}
		onSubmit={handleSubmit}
		extra={daysExtra}
	/>

	<ConfirmDialog
		bind:open={withdrawOpen}
		title={tk('withdraw')}
		description={tk('withdrawConfirmTitle')}
		confirmText={tc('actions.confirm')}
		loading={withdrawing}
		onConfirm={confirmWithdraw}
	/>

	<ConfirmDialog
		bind:open={deleteOpen}
		title={tc('actions.deleteConfirm')}
		description={tk('deleteConfirmTitle')}
		confirmText={tc('actions.delete')}
		loading={deleting}
		onConfirm={confirmDelete}
	/>
</div>

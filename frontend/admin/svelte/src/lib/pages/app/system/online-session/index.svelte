<script lang="ts">
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { PaginationQuery } from '@go-wind/admin-core';
	import { Button } from '#lib/components/ui/button/index.js';
	import ListTable, { type TableColumn } from '#lib/components/crud/ListTable.svelte';
	import SearchForm from '#lib/components/crud/SearchForm.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import { apiClient } from '#api/client.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { tf } from '#lib/core/field-label.js';

	const tc = (key: string, params?: Record<string, string | number>) => t(key, params, { ns: 'common' });

	let searchValues = $state<Record<string, string>>({ username: '' });
	let rows = $state<Record<string, unknown>[]>([]);
	let total = $state(0);
	let page = $state(1);
	let pageSize = $state(10);
	let loading = $state(false);
	let loadError = $state<string | null>(null);
	let target = $state<Record<string, unknown> | null>(null);
	let confirmOpen = $state(false);
	let kicking = $state(false);

	const columns = $derived<TableColumn[]>([
		{ key: 'username', label: tf('username') },
		{ key: 'clientType', label: tf('clientType') },
		{ key: 'ipAddress', label: tf('ipAddress') },
		{ key: 'userAgent', label: tf('userAgent') },
		{ key: 'loginAt', label: tf('loginAt') },
		{ key: 'current', label: tf('current') },
	]);

	async function load(): Promise<void> {
		loading = true;
		loadError = null;
		try {
			const formValues = searchValues.username ? { username: searchValues.username } : {};
			const query = new PaginationQuery({ paging: { page, pageSize }, formValues });
			const resp = await apiClient.onlineSessionService.ListOnlineSession(
				query.toRawParams() as never,
			);
			rows = (resp.items ?? []) as Record<string, unknown>[];
			total = Number(resp.total ?? 0);
		} catch (error) {
			console.error('[OnlineSession] list failed:', error);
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
		searchValues = { username: '' };
		page = 1;
		void load();
	}

	function askKick(row: Record<string, unknown>): void {
		target = row;
		confirmOpen = true;
	}

	async function confirmKick(): Promise<void> {
		if (!target) return;
		kicking = true;
		try {
			await apiClient.onlineSessionService.ForceLogoutSession({
				userId: target.userId as string,
				clientType: target.clientType as never,
				jti: target.jti as string,
			} as never);
			toast.success(tc('actions.operationSuccess'));
			confirmOpen = false;
			target = null;
			await load();
		} catch (error) {
			console.error('[OnlineSession] force logout failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			kicking = false;
		}
	}

	onMount(() => {
		void load();
	});
</script>

<div class="flex flex-col gap-4">
	<div class="rounded-xl border bg-card p-5 shadow-card">
		<SearchForm
			fields={[{ name: 'username', label: tf('username') }]}
			bind:values={searchValues}
			{loading}
			onSearch={handleSearch}
			onReset={handleReset}
		/>
	</div>

	<h1 class="text-lg font-semibold tracking-tight text-gowind-primary">{t('routes.system.onlineSessions')}</h1>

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
		<Button variant="ghost" size="sm" onclick={() => askKick(row)}>
			{tc('actions.forceLogout')}
		</Button>
	{/snippet}

	<ConfirmDialog
		bind:open={confirmOpen}
		title={tc('actions.forceLogout')}
		description={String(target?.username ?? '')}
		confirmText={tc('actions.forceLogout')}
		loading={kicking}
		onConfirm={confirmKick}
	/>
</div>

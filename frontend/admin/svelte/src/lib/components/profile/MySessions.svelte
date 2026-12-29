<script lang="ts">
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { Button } from '#lib/components/ui/button/index.js';
	import ListTable, { type TableColumn } from '#lib/components/crud/ListTable.svelte';
	import StatusTag from '#lib/components/crud/StatusTag.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import { apiClient } from '#api/client.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { tf } from '#lib/core/field-label.js';

	let rows = $state<Record<string, unknown>[]>([]);
	let loading = $state(true);
	let loadError = $state<string | null>(null);
	let target = $state<Record<string, unknown> | null>(null);
	let confirmOpen = $state(false);
	let revoking = $state(false);

	const tc = (key: string) => t(key, undefined, { ns: 'common' });

	const columns = $derived<TableColumn[]>([
		{ key: 'clientType', label: tf('clientType') },
		{ key: 'ipAddress', label: tf('ipAddress') },
		{ key: 'userAgent', label: tf('userAgent') },
		{ key: 'loginAt', label: tf('loginAt') },
		{ key: 'current', label: tc('sessions.current'), tag: true },
	]);

	async function load(): Promise<void> {
		loading = true;
		loadError = null;
		try {
			const resp = await apiClient.onlineSessionService.ListMyOnlineSession({} as never);
			rows = (resp.items ?? []) as Record<string, unknown>[];
		} catch (error) {
			console.error('[MySessions] load failed:', error);
			loadError = getErrorMsg(error);
			toast.error(loadError);
		} finally {
			loading = false;
		}
	}

	function askRevoke(row: Record<string, unknown>): void {
		target = row;
		confirmOpen = true;
	}

	async function confirmRevoke(): Promise<void> {
		if (!target) return;
		revoking = true;
		try {
			await apiClient.onlineSessionService.RevokeMyOnlineSession({
				clientType: target.clientType as never,
				jti: target.jti as string,
			} as never);
			toast.success(tc('sessions.revokeSuccess'));
			confirmOpen = false;
			target = null;
			await load();
		} catch (error) {
			console.error('[MySessions] revoke failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			revoking = false;
		}
	}

	onMount(() => {
		void load();
	});
</script>

<div class="rounded-xl border bg-card p-5 shadow-card">
	<h2 class="text-sm font-semibold text-gowind-primary">{tc('sessions.title')}</h2>
	<p class="mt-1 text-xs text-gowind-secondary">{tc('sessions.hint')}</p>
	<div class="mt-4">
		<ListTable
			{columns}
			{rows}
			{loading}
			error={loadError}
			onRetry={load}
			total={rows.length}
			page={1}
			pageSize={Math.max(10, rows.length)}
			actions={rowActions}
		/>
	</div>

	{#snippet rowActions(row: Record<string, unknown>)}
		<div class="flex justify-end">
			{#if row.current}
				<StatusTag value="ON" />
			{:else}
				<Button variant="ghost" size="sm" onclick={() => askRevoke(row)}>
					{tc('sessions.revoke')}
				</Button>
			{/if}
		</div>
	{/snippet}

	<ConfirmDialog
		bind:open={confirmOpen}
		title={tc('sessions.revokeConfirm')}
		description={String(target?.ipAddress ?? '')}
		confirmText={tc('sessions.revoke')}
		loading={revoking}
		onConfirm={confirmRevoke}
	/>
</div>

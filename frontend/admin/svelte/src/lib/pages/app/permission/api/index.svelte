<script lang="ts">
	import { toast } from 'svelte-sonner';
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import AccessControl from '#lib/components/crud/AccessControl.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { apiCrud } from '#api/hooks/crud.js';
	import { apiClient } from '#api/client.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { tf } from '#lib/core/field-label.js';

	const tc = (key: string) => t(key, undefined, { ns: 'common' });
	let syncing = $state(false);

	const columns = $derived<TableColumn[]>([
		{ key: 'operation', label: tf('operation') },
		{ key: 'method', label: tf('method') },
		{ key: 'path', label: tf('path') },
		{ key: 'module', label: tf('module') },
		{ key: 'status', label: tf('status') },
		{ key: 'createdAt', label: tf('createdAt') },
	]);
	const fields = $derived<FormField[]>([
		{ name: 'operation', label: tf('operation'), type: 'text', required: true },
		{
			name: 'method',
			label: tf('method'),
			type: 'select',
			required: true,
			options: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'].map((value) => ({
				label: value,
				value,
			})),
		},
		{ name: 'path', label: tf('path'), type: 'text', required: true },
		{ name: 'module', label: tf('module'), type: 'text' },
		{
			name: 'status',
			label: tf('status'),
			type: 'select',
			options: [
				{ label: 'ON', value: 'ON' },
				{ label: 'OFF', value: 'OFF' },
			],
		},
		{ name: 'description', label: tf('description'), type: 'textarea' },
	]);
	const searchFields = $derived<SearchField[]>([
		{ name: 'path', label: tf('path') },
		{ name: 'operation', label: tf('operation') },
	]);

	async function syncApis(): Promise<void> {
		if (syncing) return;
		syncing = true;
		try {
			await apiClient.apiService.SyncApis({} as never);
			toast.success(tc('actions.operationSuccess'));
		} catch (error) {
			console.error('[Api] sync failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			syncing = false;
		}
	}
</script>

{#snippet toolbar()}
	<AccessControl authority={['sys:platform_admin']}>
		<Button variant="outline" size="sm" onclick={syncApis} disabled={syncing}>
			{syncing ? t('crud.loading', undefined, { ns: 'common' }) : tc('actions.syncApis')}
		</Button>
	</AccessControl>
{/snippet}

<EntityCrudPage
	title={t('routes.permission.api')}
	{columns}
	{fields}
	{searchFields}
	data={apiCrud}
	toolbar={toolbar}
/>

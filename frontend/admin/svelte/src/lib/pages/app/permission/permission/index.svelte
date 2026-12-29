<script lang="ts">
	import { toast } from 'svelte-sonner';
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import AccessControl from '#lib/components/crud/AccessControl.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { permissionCrud } from '#api/hooks/crud.js';
	import { apiClient } from '#api/client.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { tf } from '#lib/core/field-label.js';

	const tc = (key: string) => t(key, undefined, { ns: 'common' });
	let syncing = $state(false);

	const columns = $derived<TableColumn[]>([
		{ key: 'name', label: tf('name') },
		{ key: 'code', label: tf('code') },
		{ key: 'groupName', label: tf('groupName') },
		{ key: 'status', label: tf('status') },
		{ key: 'description', label: tf('description') },
		{ key: 'createdAt', label: tf('createdAt') },
	]);
	const fields = $derived<FormField[]>([
		{ name: 'name', label: tf('name'), type: 'text', required: true },
		{ name: 'code', label: tf('code'), type: 'text', required: true },
		{ name: 'groupId', label: tf('groupId'), type: 'text' },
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
		{ name: 'name', label: tf('name') },
		{ name: 'code', label: tf('code') },
	]);

	async function syncPermissions(): Promise<void> {
		if (syncing) return;
		syncing = true;
		try {
			await apiClient.permissionService.SyncPermissions({} as never);
			toast.success(tc('actions.operationSuccess'));
		} catch (error) {
			console.error('[Permission] sync failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			syncing = false;
		}
	}
</script>

{#snippet toolbar()}
	<AccessControl authority={['sys:platform_admin']}>
		<Button variant="outline" size="sm" onclick={syncPermissions} disabled={syncing}>
			{syncing ? t('crud.loading', undefined, { ns: 'common' }) : tc('actions.syncPermissions')}
		</Button>
	</AccessControl>
{/snippet}

<EntityCrudPage
	title={t('routes.permission.code')}
	{columns}
	{fields}
	{searchFields}
	data={permissionCrud}
	toolbar={toolbar}
/>

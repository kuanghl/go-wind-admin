<script lang="ts">
	import { toast } from 'svelte-sonner';
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import AccessControl from '#lib/components/crud/AccessControl.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { menuCrud } from '#api/hooks/crud.js';
	import { apiClient } from '#api/client.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { tf } from '#lib/core/field-label.js';
	import { businessRoutes } from '#lib/router/routes.js';
	import { buildSyncMenusRequest } from '#lib/router/sync-menus.js';

	const tc = (key: string) => t(key, undefined, { ns: 'common' });

	let syncing = $state(false);

	const columns = $derived<TableColumn[]>([
		{ key: 'name', label: tf('name') },
		{ key: 'path', label: tf('path') },
		{ key: 'component', label: tf('component') },
		{ key: 'type', label: tf('type') },
		{ key: 'status', label: tf('status') },
		{ key: 'createdAt', label: tf('createdAt') },
	]);
	const fields = $derived<FormField[]>([
		{ name: 'name', label: tf('name'), type: 'text', required: true },
		{ name: 'path', label: tf('path'), type: 'text', required: true },
		{ name: 'component', label: tf('component'), type: 'text' },
		{
			name: 'type',
			label: tf('type'),
			type: 'select',
			options: ['CATALOG', 'MENU', 'BUTTON', 'LINK', 'EMBEDDED'].map((value) => ({
				label: value,
				value,
			})),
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
		{ name: 'redirect', label: tf('redirect'), type: 'text' },
		{ name: 'alias', label: tf('alias'), type: 'text' },
		{ name: 'parentId', label: tf('parentId'), type: 'text' },
	]);
	const searchFields = $derived<SearchField[]>([
		{ name: 'name', label: tf('name') },
		{ name: 'path', label: tf('path') },
	]);

	async function syncMenus(): Promise<void> {
		if (syncing) return;
		syncing = true;
		try {
			const request = buildSyncMenusRequest(businessRoutes, (key) => t(key));
			await apiClient.menuService.SyncMenus(request);
			toast.success(tc('actions.operationSuccess'));
		} catch (error) {
			console.error('[Menu] sync failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			syncing = false;
		}
	}
</script>

{#snippet toolbar()}
	<AccessControl authority={['sys:platform_admin']}>
		<Button variant="outline" size="sm" onclick={syncMenus} disabled={syncing}>
			{syncing ? t('crud.loading', undefined, { ns: 'common' }) : tc('actions.syncMenus')}
		</Button>
	</AccessControl>
{/snippet}

<EntityCrudPage
	title={t('routes.permission.menu')}
	{columns}
	{fields}
	{searchFields}
	data={menuCrud}
	toolbar={toolbar}
/>

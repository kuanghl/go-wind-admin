<script lang="ts">
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import { operationAuditLogCrud } from '#api/hooks/crud.js';
	import { tf } from '#lib/core/field-label.js';
	import { t } from '#lib/core/i18n.svelte.js';

	const columns = $derived<TableColumn[]>([{ key: 'username', label: tf('username') }, { key: 'action', label: tf('action') }, { key: 'resourceType', label: tf('resourceType') }, { key: 'resourceId', label: tf('resourceId') }, { key: 'success', label: tf('success') }, { key: 'ipAddress', label: tf('ipAddress') }, { key: 'createdAt', label: tf('createdAt') }]);
	const fields = $derived<FormField[]>([]);
	const searchFields = $derived<SearchField[]>([{ name: 'username', label: tf('username') }]);
</script>

<EntityCrudPage
	title={t('routes.log.operationAuditLog')}
	{columns}
	{fields}
	{searchFields}
	data={operationAuditLogCrud}
/>

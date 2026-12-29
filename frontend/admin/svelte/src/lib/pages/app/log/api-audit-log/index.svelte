<script lang="ts">
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import { apiAuditLogCrud } from '#api/hooks/crud.js';
	import { tf } from '#lib/core/field-label.js';
	import { t } from '#lib/core/i18n.svelte.js';

	const columns = $derived<TableColumn[]>([{ key: 'username', label: tf('username') }, { key: 'httpMethod', label: tf('httpMethod') }, { key: 'path', label: tf('path') }, { key: 'statusCode', label: tf('statusCode'), align: 'right' }, { key: 'latencyMs', label: tf('latencyMs'), align: 'right' }, { key: 'success', label: tf('success') }, { key: 'createdAt', label: tf('createdAt') }]);
	const fields = $derived<FormField[]>([]);
	const searchFields = $derived<SearchField[]>([{ name: 'username', label: tf('username') }, { name: 'path', label: tf('path') }]);
</script>

<EntityCrudPage
	title={t('routes.log.apiAuditLog')}
	{columns}
	{fields}
	{searchFields}
	data={apiAuditLogCrud}
/>

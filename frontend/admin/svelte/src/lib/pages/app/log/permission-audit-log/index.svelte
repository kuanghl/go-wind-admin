<script lang="ts">
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import { permissionAuditLogCrud } from '#api/hooks/crud.js';
	import { tf } from '#lib/core/field-label.js';
	import { t } from '#lib/core/i18n.svelte.js';

	const columns = $derived<TableColumn[]>([{ key: 'operatorName', label: tf('operatorName') }, { key: 'action', label: tf('action') }, { key: 'targetType', label: tf('targetType') }, { key: 'targetName', label: tf('targetName') }, { key: 'reason', label: tf('reason') }, { key: 'createdAt', label: tf('createdAt') }]);
	const fields = $derived<FormField[]>([]);
	const searchFields = $derived<SearchField[]>([{ name: 'operatorName', label: tf('operatorName') }, { name: 'targetName', label: tf('targetName') }]);
</script>

<EntityCrudPage
	title={t('routes.log.permissionAuditLog')}
	{columns}
	{fields}
	{searchFields}
	data={permissionAuditLogCrud}
/>

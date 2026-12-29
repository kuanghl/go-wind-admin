<script lang="ts">
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import { configCrud } from '#api/hooks/crud.js';
	import { tf } from '#lib/core/field-label.js';
	import { t } from '#lib/core/i18n.svelte.js';

	const columns = $derived<TableColumn[]>([{ key: 'key', label: tf('key') }, { key: 'name', label: tf('name') }, { key: 'value', label: tf('value') }, { key: 'valueType', label: tf('valueType') }, { key: 'isBuiltIn', label: tf('isBuiltIn') }, { key: 'updatedAt', label: tf('updatedAt') }]);
	const fields = $derived<FormField[]>([{ name: 'name', label: tf('name'), required: true }, { name: 'key', label: tf('key'), required: true }, { name: 'value', label: tf('value'), type: 'textarea' }, { name: 'valueType', label: tf('valueType'), type: 'select', options: [{ label: 'STRING', value: 'STRING' }, { label: 'INT', value: 'INT' }, { label: 'BOOL', value: 'BOOL' }] }]);
	const searchFields = $derived<SearchField[]>([{ name: 'name', label: tf('name') }, { name: 'key', label: tf('key') }]);
</script>

<EntityCrudPage
	title={t('routes.system.config')}
	{columns}
	{fields}
	{searchFields}
	data={configCrud}
/>

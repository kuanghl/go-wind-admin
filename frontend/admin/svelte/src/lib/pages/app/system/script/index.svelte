<script lang="ts">
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import { scriptCrud } from '#api/hooks/crud.js';
	import { tf } from '#lib/core/field-label.js';
	import { t } from '#lib/core/i18n.svelte.js';

	const columns = $derived<TableColumn[]>([{ key: 'name', label: tf('name') }, { key: 'hookPoint', label: tf('hookPoint') }, { key: 'language', label: tf('language') }, { key: 'priority', label: tf('priority'), align: 'right' }, { key: 'isEnabled', label: tf('isEnabled') }, { key: 'version', label: tf('version'), align: 'right' }, { key: 'updatedAt', label: tf('updatedAt') }]);
	const fields = $derived<FormField[]>([{ name: 'name', label: tf('name'), required: true }, { name: 'hookPoint', label: tf('hookPoint') }, { name: 'language', label: tf('language'), type: 'select', options: [{ label: 'LUA', value: 'LUA' }, { label: 'JAVASCRIPT', value: 'JAVASCRIPT' }] }, { name: 'priority', label: tf('priority'), type: 'number' }, { name: 'critical', label: tf('critical'), type: 'switch' }, { name: 'isEnabled', label: tf('isEnabled'), type: 'switch' }, { name: 'description', label: tf('description'), type: 'textarea' }, { name: 'source', label: tf('source'), type: 'textarea' }]);
	const searchFields = $derived<SearchField[]>([{ name: 'name', label: tf('name') }]);
</script>

<EntityCrudPage
	title={t('routes.system.scripts')}
	{columns}
	{fields}
	{searchFields}
	data={scriptCrud}
/>

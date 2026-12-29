<script lang="ts">
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import { aiProviderCrud } from '#api/hooks/crud.js';
	import { tf } from '#lib/core/field-label.js';
	import { t } from '#lib/core/i18n.svelte.js';

	const columns = $derived<TableColumn[]>([{ key: 'name', label: tf('name') }, { key: 'modelName', label: tf('modelName') }, { key: 'modelType', label: tf('modelType') }, { key: 'baseUrl', label: tf('baseUrl') }, { key: 'isDefault', label: tf('isDefault') }, { key: 'isEnabled', label: tf('isEnabled') }, { key: 'updatedAt', label: tf('updatedAt') }]);
	const fields = $derived<FormField[]>([{ name: 'name', label: tf('name'), required: true }, { name: 'modelName', label: tf('modelName'), required: true }, { name: 'baseUrl', label: tf('baseUrl') }, { name: 'modelType', label: tf('modelType'), type: 'select', options: [{ label: 'CLOUD', value: 'CLOUD' }, { label: 'LOCAL', value: 'LOCAL' }] }, { name: 'apiKey', label: tf('apiKey') }, { name: 'isDefault', label: tf('isDefault'), type: 'switch' }, { name: 'isEnabled', label: tf('isEnabled'), type: 'switch' }, { name: 'remark', label: tf('remark'), type: 'textarea' }]);
	const searchFields = $derived<SearchField[]>([{ name: 'name', label: tf('name') }]);
</script>

<EntityCrudPage
	title={t('routes.ai.providers')}
	{columns}
	{fields}
	{searchFields}
	data={aiProviderCrud}
/>

<script lang="ts">
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import { internalMessageCategoryCrud } from '#api/hooks/crud.js';
	import { tf } from '#lib/core/field-label.js';
	import { t } from '#lib/core/i18n.svelte.js';

	const columns = $derived<TableColumn[]>([{ key: 'name', label: tf('name') }, { key: 'code', label: tf('code') }, { key: 'sortOrder', label: tf('sortOrder'), align: 'right' }, { key: 'isEnabled', label: tf('isEnabled') }, { key: 'updatedAt', label: tf('updatedAt') }]);
	const fields = $derived<FormField[]>([{ name: 'name', label: tf('name'), required: true }, { name: 'code', label: tf('code'), required: true }, { name: 'sortOrder', label: tf('sortOrder'), type: 'number' }, { name: 'isEnabled', label: tf('isEnabled'), type: 'switch' }, { name: 'iconUrl', label: tf('iconUrl') }]);
	const searchFields = $derived<SearchField[]>([{ name: 'name', label: tf('name') }]);
</script>

<EntityCrudPage
	title={t('routes.internalMessage.internalMessageCategory')}
	{columns}
	{fields}
	{searchFields}
	data={internalMessageCategoryCrud}
/>

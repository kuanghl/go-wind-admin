<script lang="ts">
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import { accessKeyCrud } from '#api/hooks/crud.js';
	import { tf } from '#lib/core/field-label.js';
	import { t } from '#lib/core/i18n.svelte.js';

	const columns = $derived<TableColumn[]>([{ key: 'accessKey', label: tf('accessKey') }, { key: 'name', label: tf('name') }, { key: 'status', label: tf('status') }, { key: 'expiresAt', label: tf('expiresAt') }, { key: 'lastUsedAt', label: tf('lastUsedAt') }, { key: 'createdAt', label: tf('createdAt') }]);
	const fields = $derived<FormField[]>([{ name: 'name', label: tf('name'), required: true }]);
	const searchFields = $derived<SearchField[]>([{ name: 'name', label: tf('name') }]);
</script>

<EntityCrudPage
	title={t('routes.system.accessKeys')}
	{columns}
	{fields}
	{searchFields}
	data={accessKeyCrud}
/>

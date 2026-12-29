<script lang="ts">
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import { languageCrud } from '#api/hooks/crud.js';
	import { tf } from '#lib/core/field-label.js';
	import { t } from '#lib/core/i18n.svelte.js';

	const columns = $derived<TableColumn[]>([{ key: 'languageName', label: tf('languageName') }, { key: 'languageCode', label: tf('languageCode') }, { key: 'nativeName', label: tf('nativeName') }, { key: 'isDefault', label: tf('isDefault') }, { key: 'isEnabled', label: tf('isEnabled') }, { key: 'sortOrder', label: tf('sortOrder'), align: 'right' }]);
	const fields = $derived<FormField[]>([{ name: 'languageName', label: tf('languageName'), required: true }, { name: 'languageCode', label: tf('languageCode'), required: true }, { name: 'nativeName', label: tf('nativeName') }, { name: 'sortOrder', label: tf('sortOrder'), type: 'number' }, { name: 'isDefault', label: tf('isDefault'), type: 'switch' }, { name: 'isEnabled', label: tf('isEnabled'), type: 'switch' }]);
	const searchFields = $derived<SearchField[]>([{ name: 'languageName', label: tf('languageName') }]);
</script>

<EntityCrudPage
	title={t('routes.system.language')}
	{columns}
	{fields}
	{searchFields}
	data={languageCrud}
/>

<script lang="ts">
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import { notificationTemplateCrud } from '#api/hooks/crud.js';
	import { tf } from '#lib/core/field-label.js';
	import { t } from '#lib/core/i18n.svelte.js';

	const columns = $derived<TableColumn[]>([{ key: 'name', label: tf('name') }, { key: 'code', label: tf('code') }, { key: 'isEnabled', label: tf('isEnabled') }, { key: 'titleTemplate', label: tf('titleTemplate') }, { key: 'updatedAt', label: tf('updatedAt') }]);
	const fields = $derived<FormField[]>([{ name: 'name', label: tf('name'), required: true }, { name: 'code', label: tf('code'), required: true }, { name: 'titleTemplate', label: tf('titleTemplate') }, { name: 'contentTemplate', label: tf('contentTemplate'), type: 'textarea' }, { name: 'isEnabled', label: tf('isEnabled'), type: 'switch' }, { name: 'remark', label: tf('remark'), type: 'textarea' }]);
	const searchFields = $derived<SearchField[]>([{ name: 'name', label: tf('name') }, { name: 'code', label: tf('code') }]);
</script>

<EntityCrudPage
	title={t('routes.notification.templates')}
	{columns}
	{fields}
	{searchFields}
	data={notificationTemplateCrud}
/>

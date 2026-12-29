<script lang="ts">
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import { taskCrud } from '#api/hooks/crud.js';
	import { tf } from '#lib/core/field-label.js';
	import { t } from '#lib/core/i18n.svelte.js';

	const columns = $derived<TableColumn[]>([{ key: 'name', label: tf('name') }, { key: 'typeName', label: tf('typeName') }, { key: 'cronSpec', label: tf('cronSpec') }, { key: 'enable', label: tf('enable') }, { key: 'taskPayload', label: tf('taskPayload') }, { key: 'updatedAt', label: tf('updatedAt') }]);
	const fields = $derived<FormField[]>([{ name: 'name', label: tf('name'), required: true }, { name: 'type', label: tf('type'), type: 'select', options: [{ label: 'DELAY', value: 'DELAY' }, { label: 'PERIODIC', value: 'PERIODIC' }, { label: 'WAIT_RESULT', value: 'WAIT_RESULT' }] }, { name: 'cronSpec', label: tf('cronSpec') }, { name: 'taskPayload', label: tf('taskPayload'), type: 'textarea' }, { name: 'enable', label: tf('enable'), type: 'switch' }, { name: 'remark', label: tf('remark'), type: 'textarea' }]);
	const searchFields = $derived<SearchField[]>([{ name: 'name', label: tf('name') }]);
</script>

<EntityCrudPage
	title={t('routes.system.task')}
	{columns}
	{fields}
	{searchFields}
	data={taskCrud}
/>

<script lang="ts">
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import { aiAgentCrud } from '#api/hooks/crud.js';
	import { tf } from '#lib/core/field-label.js';
	import { t } from '#lib/core/i18n.svelte.js';

	const columns = $derived<TableColumn[]>([{ key: 'name', label: tf('name') }, { key: 'description', label: tf('description') }, { key: 'enabled', label: tf('enabled') }, { key: 'updatedAt', label: tf('updatedAt') }]);
	const fields = $derived<FormField[]>([{ name: 'name', label: tf('name'), required: true }, { name: 'description', label: tf('description'), type: 'textarea' }, { name: 'enabled', label: tf('enabled'), type: 'switch' }, { name: 'graph', label: tf('graph'), type: 'textarea' }]);
	const searchFields = $derived<SearchField[]>([{ name: 'name', label: tf('name') }]);
</script>

<EntityCrudPage
	title={t('routes.ai.agents')}
	{columns}
	{fields}
	{searchFields}
	data={aiAgentCrud}
/>

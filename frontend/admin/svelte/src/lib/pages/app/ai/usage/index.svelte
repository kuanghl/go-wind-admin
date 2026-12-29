<script lang="ts">
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import { aiUsageLogCrud } from '#api/hooks/crud.js';
	import { tf } from '#lib/core/field-label.js';
	import { t } from '#lib/core/i18n.svelte.js';

	const columns = $derived<TableColumn[]>([{ key: 'modelName', label: tf('modelName') }, { key: 'promptTokens', label: tf('promptTokens'), align: 'right' }, { key: 'completionTokens', label: tf('completionTokens'), align: 'right' }, { key: 'totalTokens', label: tf('totalTokens'), align: 'right' }, { key: 'durationMs', label: tf('durationMs'), align: 'right' }, { key: 'createdAt', label: tf('createdAt') }]);
	const fields = $derived<FormField[]>([]);
	const searchFields = $derived<SearchField[]>([{ name: 'modelName', label: tf('modelName') }]);
</script>

<EntityCrudPage
	title={t('routes.ai.usage')}
	{columns}
	{fields}
	{searchFields}
	data={aiUsageLogCrud}
/>

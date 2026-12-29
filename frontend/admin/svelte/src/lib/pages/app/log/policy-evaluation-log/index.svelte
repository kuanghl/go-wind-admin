<script lang="ts">
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import { policyEvaluationLogCrud } from '#api/hooks/crud.js';
	import { tf } from '#lib/core/field-label.js';
	import { t } from '#lib/core/i18n.svelte.js';

	const columns = $derived<TableColumn[]>([{ key: 'userId', label: tf('userId') }, { key: 'requestMethod', label: tf('requestMethod') }, { key: 'requestPath', label: tf('requestPath') }, { key: 'result', label: tf('result') }, { key: 'policyId', label: tf('policyId') }, { key: 'createdAt', label: tf('createdAt') }]);
	const fields = $derived<FormField[]>([]);
	const searchFields = $derived<SearchField[]>([{ name: 'userId', label: tf('userId') }, { name: 'requestPath', label: tf('requestPath') }]);
</script>

<EntityCrudPage
	title={t('routes.log.policyEvaluationLog')}
	{columns}
	{fields}
	{searchFields}
	data={policyEvaluationLogCrud}
/>

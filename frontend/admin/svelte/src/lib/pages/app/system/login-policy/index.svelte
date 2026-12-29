<script lang="ts">
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import { loginPolicyCrud } from '#api/hooks/crud.js';
	import { tf } from '#lib/core/field-label.js';
	import { t } from '#lib/core/i18n.svelte.js';

	const columns = $derived<TableColumn[]>([{ key: 'type', label: tf('type') }, { key: 'method', label: tf('method') }, { key: 'value', label: tf('value') }, { key: 'reason', label: tf('reason') }, { key: 'targetId', label: tf('targetId') }, { key: 'createdAt', label: tf('createdAt') }]);
	const fields = $derived<FormField[]>([{ name: 'type', label: tf('type'), type: 'select', required: true, options: [{ label: 'WHITELIST', value: 'WHITELIST' }, { label: 'BLACKLIST', value: 'BLACKLIST' }] }, { name: 'method', label: tf('method'), type: 'select', required: true, options: [{ label: 'IP', value: 'IP' }, { label: 'DEVICE', value: 'DEVICE' }, { label: 'MAC', value: 'MAC' }, { label: 'REGION', value: 'REGION' }, { label: 'TIME', value: 'TIME' }] }, { name: 'value', label: tf('value') }, { name: 'reason', label: tf('reason') }, { name: 'targetId', label: tf('targetId') }]);
	const searchFields = $derived<SearchField[]>([{ name: 'value', label: tf('value') }]);
</script>

<EntityCrudPage
	title={t('routes.system.loginPolicy')}
	{columns}
	{fields}
	{searchFields}
	data={loginPolicyCrud}
/>

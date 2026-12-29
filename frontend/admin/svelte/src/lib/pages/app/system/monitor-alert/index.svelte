<script lang="ts">
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import { monitorAlertCrud } from '#api/hooks/crud.js';
	import { tf } from '#lib/core/field-label.js';
	import { t } from '#lib/core/i18n.svelte.js';

	const columns = $derived<TableColumn[]>([{ key: 'name', label: tf('name') }, { key: 'metric', label: tf('metric') }, { key: 'op', label: tf('op') }, { key: 'threshold', label: tf('threshold'), align: 'right' }, { key: 'isEnabled', label: tf('isEnabled') }, { key: 'lastValue', label: tf('lastValue'), align: 'right' }, { key: 'lastFiring', label: tf('lastFiring') }]);
	const fields = $derived<FormField[]>([{ name: 'name', label: tf('name'), required: true }, { name: 'metric', label: tf('metric'), type: 'select', required: true, options: [{ label: 'DB_OPEN_CONNECTIONS', value: 'DB_OPEN_CONNECTIONS' }, { label: 'DB_PING_FAIL', value: 'DB_PING_FAIL' }, { label: 'GO_GOROUTINES', value: 'GO_GOROUTINES' }, { label: 'GO_MEM_ALLOC_MB', value: 'GO_MEM_ALLOC_MB' }, { label: 'REDIS_DB_SIZE', value: 'REDIS_DB_SIZE' }] }, { name: 'op', label: tf('op'), type: 'select', options: [{ label: 'GE', value: 'GE' }, { label: 'LE', value: 'LE' }] }, { name: 'threshold', label: tf('threshold'), type: 'number' }, { name: 'target', label: tf('target') }, { name: 'cooldownMinutes', label: tf('cooldownMinutes'), type: 'number' }, { name: 'isEnabled', label: tf('isEnabled'), type: 'switch' }, { name: 'remark', label: tf('remark'), type: 'textarea' }]);
	const searchFields = $derived<SearchField[]>([{ name: 'name', label: tf('name') }]);
</script>

<EntityCrudPage
	title={t('routes.system.monitorAlerts')}
	{columns}
	{fields}
	{searchFields}
	data={monitorAlertCrud}
/>

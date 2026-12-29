<script lang="ts">
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import { notificationDeliveryCrud } from '#api/hooks/crud.js';
	import { tf } from '#lib/core/field-label.js';
	import { t } from '#lib/core/i18n.svelte.js';

	const columns = $derived<TableColumn[]>([{ key: 'eventType', label: tf('eventType') }, { key: 'channel', label: tf('channel') }, { key: 'target', label: tf('target') }, { key: 'status', label: tf('status') }, { key: 'attempts', label: tf('attempts'), align: 'right' }, { key: 'lastError', label: tf('lastError') }, { key: 'sentAt', label: tf('sentAt') }, { key: 'createdAt', label: tf('createdAt') }]);
	const fields = $derived<FormField[]>([]);
	const searchFields = $derived<SearchField[]>([{ name: 'eventType', label: tf('eventType') }, { name: 'target', label: tf('target') }]);
</script>

<EntityCrudPage
	title={t('routes.notification.deliveries')}
	{columns}
	{fields}
	{searchFields}
	data={notificationDeliveryCrud}
/>

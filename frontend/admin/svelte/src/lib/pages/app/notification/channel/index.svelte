<script lang="ts">
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import { notificationChannelCrud } from '#api/hooks/crud.js';
	import { tf } from '#lib/core/field-label.js';
	import { t } from '#lib/core/i18n.svelte.js';

	const columns = $derived<TableColumn[]>([{ key: 'name', label: tf('name') }, { key: 'type', label: tf('type') }, { key: 'enabled', label: tf('enabled') }, { key: 'remark', label: tf('remark') }, { key: 'updatedAt', label: tf('updatedAt') }]);
	const fields = $derived<FormField[]>([{ name: 'name', label: tf('name'), required: true }, { name: 'type', label: tf('type'), type: 'select', required: true, options: [{ label: 'EMAIL', value: 'EMAIL' }, { label: 'WEBHOOK', value: 'WEBHOOK' }, { label: 'SMS', value: 'SMS' }, { label: 'INTERNAL', value: 'INTERNAL' }, { label: 'EXT', value: 'EXT' }] }, { name: 'enabled', label: tf('enabled'), type: 'switch' }, { name: 'webhookUrl', label: tf('webhookUrl') }, { name: 'remark', label: tf('remark'), type: 'textarea' }]);
	const searchFields = $derived<SearchField[]>([{ name: 'name', label: tf('name') }]);
</script>

<EntityCrudPage
	title={t('routes.notification.channels')}
	{columns}
	{fields}
	{searchFields}
	data={notificationChannelCrud}
/>

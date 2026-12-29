<script lang="ts">
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import { notificationRuleCrud } from '#api/hooks/crud.js';
	import { tf } from '#lib/core/field-label.js';
	import { t } from '#lib/core/i18n.svelte.js';

	const columns = $derived<TableColumn[]>([{ key: 'eventType', label: tf('eventType') }, { key: 'channelId', label: tf('channelId') }, { key: 'isEnabled', label: tf('isEnabled') }, { key: 'isAsync', label: tf('isAsync') }, { key: 'remark', label: tf('remark') }, { key: 'updatedAt', label: tf('updatedAt') }]);
	const fields = $derived<FormField[]>([{ name: 'eventType', label: tf('eventType'), type: 'select', required: true, options: [{ label: 'INTERNAL_MESSAGE', value: 'INTERNAL_MESSAGE' }, { label: 'MONITOR_ALERT', value: 'MONITOR_ALERT' }, { label: 'PASSWORD_RESET_CODE', value: 'PASSWORD_RESET_CODE' }, { label: 'PHONE_BIND_CODE', value: 'PHONE_BIND_CODE' }, { label: 'CONTACT_BIND_CODE', value: 'CONTACT_BIND_CODE' }, { label: 'PLAN_EXPIRING', value: 'PLAN_EXPIRING' }, { label: 'QUOTA_EXCEEDED', value: 'QUOTA_EXCEEDED' }, { label: 'APPROVAL_FINISHED', value: 'APPROVAL_FINISHED' }, { label: 'CHANNEL_TEST_EMAIL', value: 'CHANNEL_TEST_EMAIL' }, { label: 'CHANNEL_TEST_SMS', value: 'CHANNEL_TEST_SMS' }, { label: 'CHANNEL_TEST_EXT', value: 'CHANNEL_TEST_EXT' }] }, { name: 'channelId', label: tf('channelId'), required: true }, { name: 'isEnabled', label: tf('isEnabled'), type: 'switch' }, { name: 'isAsync', label: tf('isAsync'), type: 'switch' }, { name: 'webhookUrl', label: tf('webhookUrl') }, { name: 'smsTemplateCode', label: tf('smsTemplateCode') }, { name: 'remark', label: tf('remark'), type: 'textarea' }]);
	const searchFields = $derived<SearchField[]>([{ name: 'eventType', label: tf('eventType') }]);
</script>

<EntityCrudPage
	title={t('routes.notification.rules')}
	{columns}
	{fields}
	{searchFields}
	data={notificationRuleCrud}
/>

<script lang="ts">
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import { loginAuditLogCrud } from '#api/hooks/crud.js';
	import { tf } from '#lib/core/field-label.js';
	import { t } from '#lib/core/i18n.svelte.js';

	const columns = $derived<TableColumn[]>([{ key: 'username', label: tf('username') }, { key: 'status', label: tf('status') }, { key: 'loginMethod', label: tf('loginMethod') }, { key: 'ipAddress', label: tf('ipAddress') }, { key: 'failureReason', label: tf('failureReason') }, { key: 'createdAt', label: tf('createdAt') }]);
	const fields = $derived<FormField[]>([]);
	const searchFields = $derived<SearchField[]>([{ name: 'username', label: tf('username') }]);
</script>

<EntityCrudPage
	title={t('routes.log.loginAuditLog')}
	{columns}
	{fields}
	{searchFields}
	data={loginAuditLogCrud}
/>

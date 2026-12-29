<script lang="ts">
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import { inboxCrud } from '#api/hooks/crud.js';
	import { tf } from '#lib/core/field-label.js';
	import { t } from '#lib/core/i18n.svelte.js';

	const columns = $derived<TableColumn[]>([{ key: 'title', label: tf('title') }, { key: 'content', label: tf('content') }, { key: 'status', label: tf('status') }, { key: 'receivedAt', label: tf('receivedAt') }, { key: 'readAt', label: tf('readAt') }]);
	const fields = $derived<FormField[]>([]);
	const searchFields = $derived<SearchField[]>([{ name: 'title', label: tf('title') }]);
</script>

<EntityCrudPage
	title={t('routes.profile.internalMessage')}
	{columns}
	{fields}
	{searchFields}
	data={inboxCrud}
/>

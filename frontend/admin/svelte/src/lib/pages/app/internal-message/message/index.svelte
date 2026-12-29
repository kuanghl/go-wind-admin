<script lang="ts">
	import { goto } from '$app/navigation';
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import type { TableColumn } from '#lib/components/crud/ListTable.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import { internalMessageCrud } from '#api/hooks/crud.js';
	import { tf } from '#lib/core/field-label.js';
	import { t } from '#lib/core/i18n.svelte.js';

	const columns = $derived<TableColumn[]>([
		{ key: 'title', label: tf('title') },
		{ key: 'type', label: tf('type') },
		{ key: 'status', label: tf('status'), tag: true },
		{ key: 'categoryName', label: tf('categoryName') },
		{ key: 'senderName', label: tf('senderName') },
		{ key: 'createdAt', label: tf('createdAt') },
	]);
	const fields = $derived<FormField[]>([
		{ name: 'title', label: tf('title'), type: 'text', required: true },
		{ name: 'content', label: tf('content'), type: 'textarea' },
		{ name: 'categoryId', label: tf('categoryId'), type: 'text' },
	]);
	const searchFields = $derived<SearchField[]>([{ name: 'title', label: tf('title') }]);
</script>

{#snippet toolbar()}
	<Button variant="outline" size="sm" onclick={() => goto('/internal-message/messages/create')}>
		<AppIcon name="plus" size={14} />
		{t('actions.create', undefined, { ns: 'common' })}
	</Button>
{/snippet}

<EntityCrudPage
	title={t('routes.internalMessage.internalMessage')}
	{columns}
	{fields}
	{searchFields}
	data={internalMessageCrud}
	allowCreate={false}
	allowEdit={false}
	allowDelete={true}
	toolbar={toolbar}
/>

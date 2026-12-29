<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { toast } from 'svelte-sonner';
	import { makeUpdateMask } from '@go-wind/admin-core';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import RichTextEditor from '#lib/components/common/RichTextEditor.svelte';
	import { Label } from '#lib/components/ui/label/index.js';
	import { apiClient } from '#api/client.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { tf } from '#lib/core/field-label.js';

	const tc = (key: string) => t(key, undefined, { ns: 'common' });

	let messageId = $state<string | null>(null);
	let title = $state('');
	let content = $state('');
	let categoryId = $state('');
	let type = $state('NOTIFICATION');
	let recipientUserId = $state('');
	let targetAll = $state(false);
	let saving = $state(false);
	let loading = $state(false);

	const isEdit = $derived(!!messageId);

	onMount(async () => {
		const match = /\/internal-message\/messages\/edit\/([^/]+)/.exec(page.url.pathname);
		const id = match ? decodeURIComponent(match[1]) : null;
		if (!id) return;
		messageId = id;
		loading = true;
		try {
			const message = await apiClient.internalMessageService.GetMessage({ id } as never);
			title = message.title ?? '';
			content = message.content ?? '';
			categoryId = message.categoryId ?? '';
			type = message.type ?? 'NOTIFICATION';
		} catch (error) {
			console.error('[InternalMessageEditor] load failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			loading = false;
		}
	});

	async function handleSubmit(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		if (saving) return;
		if (!title.trim() || !content.trim()) {
			toast.error(`${tf('title')} / ${tf('content')}: ${t('validation.required', undefined, { ns: 'common' })}`);
			return;
		}
		saving = true;
		try {
			if (messageId) {
				const data = { title: title.trim(), content: content.trim(), categoryId: categoryId.trim() };
				await apiClient.internalMessageService.UpdateMessage({
					id: messageId,
					data: data as never,
					updateMask: makeUpdateMask(Object.keys(data)),
				} as never);
			} else {
				await apiClient.internalMessageService.SendMessage({
					title: title.trim(),
					content: content.trim(),
					categoryId: categoryId.trim() || undefined,
					type,
					recipientUserId: recipientUserId.trim() || undefined,
					targetAll,
					targetUserIds: [],
				} as never);
			}
			toast.success(tc('actions.operationSuccess'));
			await goto('/internal-message/messages', { replace: true });
		} catch (error) {
			console.error('[InternalMessageEditor] save failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			saving = false;
		}
	}
</script>

<div class="flex flex-col gap-4">
	<div class="text-sm font-semibold text-gowind-primary">
		{t(isEdit ? 'routes.internalMessage.internalMessageEdit' : 'routes.internalMessage.internalMessageCreate')}
	</div>

	<form class="flex max-w-3xl flex-col gap-4 rounded-xl border bg-card p-5 shadow-card" onsubmit={handleSubmit}>
		<div class="flex flex-col gap-1.5">
			<Label for="msg-title">{tf('title')}</Label>
			<Input id="msg-title" bind:value={title} disabled={loading || saving} />
		</div>
		<div class="grid gap-4 sm:grid-cols-2">
			<div class="flex flex-col gap-1.5">
				<Label for="msg-category">{tf('categoryId')}</Label>
				<Input id="msg-category" bind:value={categoryId} disabled={loading || saving} />
			</div>
			{#if !isEdit}
				<div class="flex flex-col gap-1.5">
					<Label for="msg-type">{tf('type')}</Label>
					<select
						id="msg-type"
						class="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
						bind:value={type}
					>
						<option value="NOTIFICATION">NOTIFICATION</option>
						<option value="GROUP">GROUP</option>
						<option value="PRIVATE">PRIVATE</option>
					</select>
				</div>
				<div class="flex flex-col gap-1.5">
					<Label for="msg-recipient">{tf('recipientUserId')}</Label>
					<Input id="msg-recipient" bind:value={recipientUserId} disabled={saving} />
				</div>
				<label class="flex items-center gap-2 text-sm text-gowind-regular">
					<input type="checkbox" bind:checked={targetAll} />
					Target all users
				</label>
			{/if}
		</div>
		<div class="flex flex-col gap-1.5">
			<Label for="msg-content">{tf('content')}</Label>
			<RichTextEditor id="msg-content" placeholder={tf('content')} bind:value={content} />
		</div>
		<div class="flex justify-end gap-2">
			<Button type="button" variant="outline" onclick={() => goto('/internal-message/messages')} disabled={saving}>
				{tc('actions.cancel')}
			</Button>
			<Button type="submit" disabled={loading || saving}>{tc('actions.save')}</Button>
		</div>
	</form>
</div>

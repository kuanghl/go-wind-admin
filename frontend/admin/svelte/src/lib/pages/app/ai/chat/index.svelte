<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { makeUpdateMask, PaginationQuery, SSE_EVENT } from '@go-wind/admin-core';
	import type {
		aiservicev1_AiConversation,
		aiservicev1_AiKnowledgeBase,
		aiservicev1_AiMessage,
	} from '#api/generated/admin/service/v1/index.js';
	import { getSseClient } from '#lib/core/sse.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import { apiClient } from '#api/client.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { renderMarkdown } from '#lib/utils/markdown.js';

	interface ChatChunk {
		conversationId?: string;
		delta?: string;
	}
	interface ChatToolEvent {
		conversationId?: string;
		name?: string;
		arguments?: string;
		result?: string;
	}

	const tc = (key: string) => t(key, undefined, { ns: 'common' });
	const tk = (key: string) => t(`pages.ai_chat.${key}`);

	let conversations = $state<aiservicev1_AiConversation[]>([]);
	let activeId = $state<string | undefined>(undefined);
	let messages = $state<aiservicev1_AiMessage[]>([]);
	let knowledgeBases = $state<aiservicev1_AiKnowledgeBase[]>([]);
	let knowledgeBaseId = $state('');
	let input = $state('');
	let sending = $state(false);
	let streamingText = $state('');
	let toolCalls = $state<ChatToolEvent[]>([]);
	let renamingId = $state<string | undefined>(undefined);
	let renameText = $state('');
	let deleteOpen = $state(false);
	let deleteTarget = $state<aiservicev1_AiConversation | null>(null);
	let deleting = $state(false);
	let scrollEl = $state<HTMLElement | null>(null);
	let autoSelected = false;

	const activeTitle = $derived.by(() => {
		if (activeId === undefined) return tk('untitled');
		const conv = conversations.find((item) => item.id === activeId);
		return conv?.title || `#${conv?.id ?? activeId}`;
	});
	const activeKbName = $derived.by(() => {
		if (!knowledgeBaseId) return '';
		const kb = knowledgeBases.find((item) => item.id === knowledgeBaseId);
		return kb?.name || `#${knowledgeBaseId}`;
	});

	function formatConvTime(value: unknown): string {
		if (!value) return '';
		const d = new Date(String(value));
		if (Number.isNaN(d.getTime())) return '';
		const pad = (n: number) => String(n).padStart(2, '0');
		return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
	}

	function formatMsgTime(value: unknown): string {
		if (!value) return '';
		const d = new Date(String(value));
		if (Number.isNaN(d.getTime())) return '';
		const pad = (n: number) => String(n).padStart(2, '0');
		return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
	}

	function scrollToBottom(): void {
		requestAnimationFrame(() => {
			scrollEl?.scrollTo({ top: scrollEl.scrollHeight, behavior: 'smooth' });
		});
	}

	async function loadConversations(): Promise<void> {
		try {
			const query = new PaginationQuery({
				paging: { page: 1, pageSize: 100 },
				orderBy: ['-last_message_at'],
			});
			const resp = await apiClient.aiConversationService.List(query.toRawParams() as never);
			conversations = (resp.items ?? []) as aiservicev1_AiConversation[];
			if (!autoSelected && conversations.length > 0 && activeId === undefined) {
				autoSelected = true;
				activeId = conversations[0].id;
				await loadMessages(activeId);
			}
		} catch (error) {
			console.error('[AiChat] load conversations failed:', error);
			toast.error(getErrorMsg(error) || tk('fetchFailed'));
		}
	}

	async function loadMessages(id: string | undefined): Promise<void> {
		if (!id) {
			messages = [];
			return;
		}
		try {
			const query = new PaginationQuery({
				paging: { page: 1, pageSize: 200 },
				formValues: { conversation_id: id },
				orderBy: ['id'],
			});
			const resp = await apiClient.aiMessageService.List(query.toRawParams() as never);
			messages = (resp.items ?? []) as aiservicev1_AiMessage[];
			scrollToBottom();
		} catch (error) {
			console.error('[AiChat] load messages failed:', error);
			toast.error(getErrorMsg(error) || tk('fetchFailed'));
		}
	}

	async function loadKnowledgeBases(): Promise<void> {
		try {
			const query = new PaginationQuery({ paging: { page: 1, pageSize: 100 } });
			const resp = await apiClient.aiKnowledgeBaseService.List(query.toRawParams() as never);
			knowledgeBases = (resp.items ?? []) as aiservicev1_AiKnowledgeBase[];
		} catch (error) {
			console.error('[AiChat] load knowledge bases failed:', error);
		}
	}

	function selectConversation(conv: aiservicev1_AiConversation): void {
		if (!conv.id || conv.id === activeId) return;
		activeId = conv.id;
		streamingText = '';
		toolCalls = [];
		void loadMessages(activeId);
	}

	function newConversation(): void {
		activeId = undefined;
		messages = [];
		streamingText = '';
		toolCalls = [];
	}

	function focusInput(node: HTMLInputElement): void {
		node.focus();
	}

	function startRename(conv: aiservicev1_AiConversation): void {
		if (!conv.id) return;
		renamingId = conv.id;
		renameText = conv.title ?? '';
	}

	async function commitRename(conv: aiservicev1_AiConversation): Promise<void> {
		if (!conv.id || renamingId !== conv.id) return;
		const title = renameText.trim();
		renamingId = undefined;
		if (!title || title === (conv.title ?? '')) return;
		try {
			await apiClient.aiConversationService.Update({
				id: conv.id,
				data: { title } as never,
				updateMask: makeUpdateMask(['title']),
			} as never);
			toast.success(tk('renameSuccess'));
			await loadConversations();
		} catch (error) {
			console.error('[AiChat] rename conversation failed:', error);
			toast.error(getErrorMsg(error) || tk('fetchFailed'));
		}
	}

	async function confirmDelete(): Promise<void> {
		if (!deleteTarget?.id || deleting) return;
		deleting = true;
		const id = deleteTarget.id;
		try {
			await apiClient.aiConversationService.Delete({ id });
			toast.success(tk('deleteSuccess'));
			if (activeId === id) {
				activeId = undefined;
				messages = [];
				streamingText = '';
				toolCalls = [];
			}
			deleteOpen = false;
			deleteTarget = null;
			await loadConversations();
		} catch (error) {
			console.error('[AiChat] delete conversation failed:', error);
			toast.error(getErrorMsg(error) || tk('fetchFailed'));
		} finally {
			deleting = false;
		}
	}

	async function handleSend(): Promise<void> {
		const content = input.trim();
		if (!content || sending) return;
		sending = true;
		streamingText = '';
		toolCalls = [];
		input = '';
		scrollToBottom();
		try {
			const resp = await apiClient.aiChatService.Chat({
				content,
				conversationId: activeId,
				knowledgeBaseId: knowledgeBaseId || undefined,
				providerId: undefined,
			} as never);
			if (resp.conversation?.id) activeId = resp.conversation.id;
			streamingText = '';
			toolCalls = [];
			await loadConversations();
			await loadMessages(activeId);
		} catch (error) {
			console.error('[AiChat] send failed:', error);
			streamingText = '';
			toolCalls = [];
			toast.error(getErrorMsg(error) || tk('chatFailed'));
		} finally {
			sending = false;
		}
	}

	function handleComposerKeydown(event: KeyboardEvent): void {
		if (event.key === 'Enter' && !event.shiftKey) {
			event.preventDefault();
			void handleSend();
		}
	}

	function handleChunk(data: unknown): void {
		const chunk = data as ChatChunk;
		if (!chunk || typeof chunk !== 'object' || !chunk.conversationId) return;
		if (activeId !== undefined && chunk.conversationId !== activeId) return;
		if (chunk.delta) streamingText += chunk.delta;
		scrollToBottom();
	}

	function handleToolEvent(data: unknown): void {
		const ev = data as ChatToolEvent;
		if (!ev || typeof ev !== 'object' || !ev.name) return;
		if (activeId !== undefined && ev.conversationId !== activeId) return;
		toolCalls = [...toolCalls, ev];
		scrollToBottom();
	}

	onMount(() => {
		void loadConversations();
		void loadKnowledgeBases();
		const client = getSseClient();
		client?.on(SSE_EVENT.AIChatChunk, handleChunk);
		client?.on(SSE_EVENT.AIChatTool, handleToolEvent);
	});

	onDestroy(() => {
		const client = getSseClient();
		client?.off(SSE_EVENT.AIChatChunk, handleChunk);
		client?.off(SSE_EVENT.AIChatTool, handleToolEvent);
	});
</script>

<div class="flex h-[calc(100vh-var(--layout-topbar-height)-var(--layout-tabs-height)-32px)] min-h-[520px] gap-3">
	<aside class="flex w-60 shrink-0 flex-col overflow-hidden rounded-xl border bg-card shadow-card">
		<div class="flex items-center gap-2 border-b px-3 py-2.5 text-xs font-medium text-gowind-secondary">
			<AppIcon name="message-circle" size={14} />
			<span class="flex-1">{tk('conversations')}</span>
			{#if conversations.length > 0}
				<span class="rounded-full bg-primary/10 px-1.5 text-[11px] text-primary">{conversations.length}</span>
			{/if}
		</div>
		<div class="px-3 pt-2">
			<Button variant="outline" size="sm" class="w-full" onclick={newConversation}>
				<AppIcon name="plus" size={14} />
				{tk('newConversation')}
			</Button>
		</div>
		<div class="flex flex-1 flex-col gap-1 overflow-y-auto p-2">
			{#if conversations.length === 0}
				<div class="flex flex-col items-center gap-2 py-8 text-xs text-gowind-secondary">
					<AppIcon name="inbox" size={24} />
					<span>{tk('noConversations')}</span>
				</div>
			{:else}
				{#each conversations as conv (conv.id)}
					<div
						role="button"
						tabindex="0"
						class="group flex cursor-pointer items-center gap-1 rounded-lg px-2 py-2 text-left transition-colors {activeId === conv.id ? 'bg-accent text-primary' : 'hover:bg-muted'}"
						onclick={() => selectConversation(conv)}
						onkeydown={(event) => {
							if (event.key === 'Enter' || event.key === ' ') {
								event.preventDefault();
								selectConversation(conv);
							}
						}}
						ondblclick={() => startRename(conv)}
					>
						<div class="min-w-0 flex-1">
							{#if renamingId === conv.id}
								<input
									class="h-6 w-full rounded border border-input bg-background px-1.5 text-xs outline-none"
									{@attach focusInput}
									bind:value={renameText}
									onclick={(event) => event.stopPropagation()}
									onkeydown={(event) => {
										event.stopPropagation();
										if (event.key === 'Enter') {
											event.preventDefault();
											void commitRename(conv);
										}
									}}
									onblur={() => void commitRename(conv)}
								/>
							{:else}
								<div class="truncate text-xs font-medium">{conv.title || `#${conv.id}`}</div>
								<div class="mt-0.5 text-[11px] text-gowind-secondary">
									{formatConvTime(conv.createdAt)}
								</div>
							{/if}
						</div>
						<div class="flex shrink-0 items-center gap-0.5 opacity-70 group-hover:opacity-100">
							<button
								type="button"
								class="rounded p-1 text-gowind-secondary hover:bg-background"
								title={tk('rename')}
								onclick={(event) => {
									event.stopPropagation();
									startRename(conv);
								}}
							>
								<AppIcon name="pencil" size={12} />
							</button>
							<button
								type="button"
								class="rounded p-1 text-destructive hover:bg-background"
								title={tk('deleteConversation')}
								onclick={(event) => {
									event.stopPropagation();
									deleteTarget = conv;
									deleteOpen = true;
								}}
							>
								<AppIcon name="trash-2" size={12} />
							</button>
						</div>
					</div>
				{/each}
			{/if}
		</div>
	</aside>

	<section class="flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card shadow-card">
		<div class="flex items-center gap-2 border-b px-4 py-2.5">
			<span class="truncate text-sm font-semibold text-gowind-primary" title={activeTitle}>{activeTitle}</span>
			{#if activeKbName}
				<span class="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] text-primary">
					<AppIcon name="book-open" size={12} />
					{activeKbName}
				</span>
			{/if}
			{#if messages.length > 0}
				<span class="rounded-full bg-muted px-1.5 text-[11px] text-gowind-secondary">{messages.length}</span>
			{/if}
		</div>

		<div bind:this={scrollEl} class="flex-1 overflow-y-auto px-4 py-4">
			{#if messages.length === 0 && !sending}
				<div class="flex h-full flex-col items-center justify-center gap-2 text-center">
					<div class="flex size-11 items-center justify-center rounded-full bg-primary/10 text-primary">
						<AppIcon name="sparkles" size={22} />
					</div>
					<div class="text-sm font-medium text-gowind-primary">{tk('emptyTitle')}</div>
					<div class="text-xs text-gowind-secondary">{tk('emptyDesc')}</div>
				</div>
			{:else}
				<div class="flex flex-col gap-4">
					{#each messages as msg, index (`${msg.id ?? ''}-${index}`)}
						<div class="flex gap-2.5 {msg.role === 'USER' ? 'flex-row-reverse' : ''}">
							<div class="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-gowind-secondary">
								<AppIcon name={msg.role === 'USER' ? 'user' : 'sparkles'} size={14} />
							</div>
							<div class="flex min-w-0 max-w-[80%] flex-col gap-1">
								<div class="flex items-center gap-2 text-[11px] text-gowind-secondary {msg.role === 'USER' ? 'justify-end' : ''}">
									<span>{msg.role === 'USER' ? tk('you') : tk('assistant')}</span>
									<span>{formatMsgTime(msg.createdAt)}</span>
								</div>
								{#if msg.role === 'USER'}
									<div class="rounded-2xl rounded-tr-sm bg-primary px-3 py-2 text-sm whitespace-pre-wrap text-primary-foreground">
										{msg.content}
									</div>
								{:else}
									<div class="rounded-2xl rounded-tl-sm bg-muted px-3 py-2 text-sm text-foreground">
										<div class="prose prose-sm max-w-none break-words [&_p]:my-1 [&_pre]:overflow-x-auto [&_pre]:rounded [&_pre]:bg-background/60 [&_pre]:p-2 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:px-1.5 [&_td]:py-0.5 [&_th]:border [&_th]:px-1.5 [&_th]:py-0.5">
											{@html renderMarkdown(msg.content || '')}
										</div>
										{#if msg.promptTokens || msg.completionTokens}
											<div class="mt-1 text-[11px] text-gowind-secondary" title={`${msg.modelName || ''} · ${msg.durationMs || 0}ms`}>
												{tk('tokensUsage').replace('{prompt}', String(msg.promptTokens ?? 0)).replace('{completion}', String(msg.completionTokens ?? 0))}
											</div>
										{/if}
									</div>
								{/if}
							</div>
						</div>
					{/each}

					{#if sending}
						<div class="flex gap-2.5">
							<div class="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
								<AppIcon name="sparkles" size={14} />
							</div>
							<div class="flex min-w-0 max-w-[80%] flex-col gap-1">
								<div class="text-[11px] text-gowind-secondary">{tk('assistant')}</div>
								<div class="rounded-2xl rounded-tl-sm bg-muted px-3 py-2 text-sm text-foreground">
									{#each toolCalls as tcItem, index (`${index}-${tcItem.name ?? ''}`)}
										<div class="mb-1.5 rounded border border-dashed px-2 py-1 text-xs text-gowind-secondary">
											<div class="font-medium">🛠 {tcItem.name}({tcItem.arguments})</div>
											<div class="mt-0.5 whitespace-pre-wrap">{tcItem.result}</div>
										</div>
									{/each}
									{#if streamingText}
										<div class="prose prose-sm max-w-none break-words [&_p]:my-1 [&_pre]:overflow-x-auto [&_pre]:rounded [&_pre]:bg-background/60 [&_pre]:p-2">
											{@html renderMarkdown(streamingText)}
										</div>
									{:else}
										<div class="flex items-center gap-1 py-0.5">
											<span class="size-1.5 animate-bounce rounded-full bg-gowind-secondary"></span>
											<span class="size-1.5 animate-bounce rounded-full bg-gowind-secondary [animation-delay:120ms]"></span>
											<span class="size-1.5 animate-bounce rounded-full bg-gowind-secondary [animation-delay:240ms]"></span>
										</div>
									{/if}
									<div class="mt-1 text-[11px] text-gowind-secondary">{tk('streaming')}</div>
								</div>
							</div>
						</div>
					{/if}
				</div>
			{/if}
		</div>

		<div class="border-t p-3">
			<div class="rounded-xl border border-input bg-background">
				<textarea
					class="min-h-16 w-full resize-none rounded-t-xl bg-transparent px-3 py-2 text-sm outline-none disabled:opacity-60"
					rows={2}
					placeholder={tk('inputPlaceholder')}
					bind:value={input}
					disabled={sending}
					onkeydown={handleComposerKeydown}
				></textarea>
				<div class="flex flex-wrap items-center justify-between gap-2 border-t px-3 py-2">
					<div class="flex items-center gap-2 text-xs text-gowind-secondary">
						<AppIcon name="book-open" size={13} />
						<span>{t('pages.ai_knowledge.knowledgeBase')}</span>
						<select
							class="h-7 max-w-[180px] rounded-md border border-input bg-background px-1.5 text-xs outline-none"
							bind:value={knowledgeBaseId}
							disabled={sending}
						>
							<option value="">{t('pages.ai_knowledge.knowledgeBasePlaceholder')}</option>
							{#each knowledgeBases as kb (kb.id)}
								<option value={kb.id}>{kb.name || `#${kb.id}`}</option>
							{/each}
						</select>
					</div>
					<div class="flex items-center gap-2">
						<span class="hidden text-[11px] text-gowind-secondary sm:inline">{tk('sendHint')}</span>
						<Button
							size="sm"
							onclick={handleSend}
							disabled={sending || !input.trim()}
						>
							<AppIcon name="send" size={14} />
							{sending ? tk('sending') : tc('actions.send')}
						</Button>
					</div>
				</div>
			</div>
		</div>
	</section>

	<ConfirmDialog
		bind:open={deleteOpen}
		title={tc('actions.deleteConfirm')}
		description={tk('deleteConversationConfirm')}
		confirmText={tc('actions.delete')}
		loading={deleting}
		onConfirm={confirmDelete}
	/>
</div>

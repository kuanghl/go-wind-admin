<script lang="ts">
	import { tick } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import QueryResultCard from './query-result-card.svelte';
	import { apiClient } from '#api/client.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { getLocale, t } from '#lib/core/i18n.svelte.js';
	import { renderMarkdown } from '#lib/utils/markdown.js';

	interface Round {
		question: string;
		sql?: string;
		columns?: string[];
		rows?: Array<{ cells: string[] }>;
		answer?: string;
		errorMessage?: string;
		loading: boolean;
	}

	const tk = (key: string) => t(`pages.ai_query.${key}`);
	const SAMPLE_KEYS = ['sample1', 'sample2', 'sample3'];

	let rounds = $state<Round[]>([]);
	let input = $state('');
	let loading = $state(false);
	let anchorEl = $state<HTMLElement | null>(null);

	async function scrollToBottom(): Promise<void> {
		await tick();
		anchorEl?.scrollIntoView({ block: 'end', behavior: 'smooth' });
	}

	async function handleAsk(): Promise<void> {
		const question = input.trim();
		if (!question || loading) return;
		const history = rounds
			.filter((round) => !round.loading && round.sql)
			.slice(-5)
			.map((round) => ({
				question: round.question,
				sql: round.sql || '',
				resultSummary: (round.rows || [])
					.slice(0, 3)
					.map((row) => row.cells.join(' | '))
					.join('；'),
			}));
		rounds = [...rounds, { question, loading: true }];
		input = '';
		loading = true;
		void scrollToBottom();
		try {
			const resp = await apiClient.aiQueryService.Ask({
				question,
				lang: getLocale(),
				withAnswer: true,
				history,
			} as never);
			const last = rounds[rounds.length - 1];
			if (last) {
				last.sql = resp.sql;
				last.columns = (resp.columns ?? []) as string[];
				last.rows = ((resp.rows ?? []) as Array<{ values?: string[] }>).map((row) => ({
					cells: (row.values ?? []) as string[],
				}));
				last.answer = resp.answer ?? '';
				last.errorMessage = resp.errorMessage ?? '';
				last.loading = false;
			}
			void scrollToBottom();
		} catch (error) {
			console.error('[AiQuery] ask failed:', error);
			toast.error(getErrorMsg(error) || tk('failed'));
			const last = rounds[rounds.length - 1];
			if (last) {
				last.loading = false;
				last.errorMessage = getErrorMsg(error) || tk('failed');
			}
		} finally {
			loading = false;
		}
	}

	function handleKeydown(event: KeyboardEvent): void {
		if (event.key === 'Enter' && !event.shiftKey) {
			event.preventDefault();
			void handleAsk();
		}
	}

	function fillSample(key: string): void {
		input = tk(key);
	}
</script>

<div class="mx-auto flex w-full max-w-4xl flex-col gap-4">
	{#if rounds.length === 0}
		<div class="flex flex-col items-center gap-3 rounded-xl border bg-card px-4 py-10 text-center shadow-card">
			<div class="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
				<AppIcon name="sparkles" size={24} />
			</div>
			<div class="text-lg font-semibold text-gowind-primary">{tk('title')}</div>
			<div class="text-sm text-gowind-secondary">{tk('emptyDesc')}</div>
			<div class="mt-2 flex flex-wrap justify-center gap-2">
				{#each SAMPLE_KEYS as key (key)}
					<Button variant="outline" size="sm" onclick={() => fillSample(key)}>{tk(key)}</Button>
				{/each}
			</div>
		</div>
	{/if}

	<div class="flex flex-col gap-4">
		{#each rounds as round, index (index)}
			<div class="flex flex-col gap-3">
				<div class="flex justify-end">
					<div class="max-w-[80%] rounded-2xl rounded-tr-sm bg-primary px-4 py-2 text-sm whitespace-pre-wrap break-words text-primary-foreground">
						{round.question}
					</div>
				</div>
				<div class="flex items-start">
					<div class="min-w-0 flex-1 rounded-xl border bg-card p-4 shadow-card">
						{#if round.loading}
							<div class="flex items-center gap-2 text-sm text-gowind-secondary">
								<span class="inline-block size-2 animate-pulse rounded-full bg-primary"></span>
								{tk('thinking')}
							</div>
						{:else}
							{#if round.sql}
								<details class="mb-3" open>
									<summary class="cursor-pointer text-xs text-gowind-secondary">{tk('generatedSql')}</summary>
									<pre class="mt-2 overflow-x-auto rounded-lg bg-muted p-3 text-xs leading-relaxed whitespace-pre-wrap">{round.sql}</pre>
								</details>
							{/if}

							{#if round.columns && round.columns.length > 0}
								<QueryResultCard columns={round.columns} rows={round.rows ?? []} />
							{/if}

							{#if round.errorMessage}
								<div class="mt-2 text-xs text-destructive">{round.errorMessage}</div>
							{:else if round.sql && (round.rows?.length ?? 0) === 0}
								<div class="mt-2 text-xs text-gowind-secondary">{tk('noRows')}</div>
							{/if}

							{#if round.answer}
								<div class="mt-3 rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm leading-relaxed">
									<span class="mb-1 inline-flex rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
										{tk('answerTag')}
									</span>
									<div class="prose prose-sm max-w-none break-words [&_p]:my-1 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:px-1.5 [&_td]:py-0.5 [&_th]:border [&_th]:px-1.5 [&_th]:py-0.5">
										{@html renderMarkdown(round.answer)}
									</div>
								</div>
							{/if}
						{/if}
					</div>
				</div>
			</div>
		{/each}
		<div bind:this={anchorEl}></div>
	</div>

	<div class="sticky bottom-0 rounded-xl border bg-card p-3 shadow-card">
		<div class="flex items-end gap-2">
			<textarea
				class="min-h-10 flex-1 resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
				rows={2}
				placeholder={tk('inputPlaceholder')}
				bind:value={input}
				disabled={loading}
				onkeydown={handleKeydown}
			></textarea>
			<Button onclick={handleAsk} disabled={loading || !input.trim()}>
				{loading ? tk('thinking') : tk('ask')}
			</Button>
		</div>
	</div>
</div>

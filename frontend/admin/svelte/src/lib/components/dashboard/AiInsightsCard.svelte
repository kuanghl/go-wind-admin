<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import { apiClient } from '#api/client.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { getLocale, t } from '#lib/core/i18n.svelte.js';
	import type { AiInsightAlert } from '#api/generated/admin/service/v1/index.js';

	let alerts = $state<AiInsightAlert[] | null>(null);
	let summary = $state('');
	let loading = $state(false);
	let error = $state<string | null>(null);

	const ALERT_I18N_KEY: Record<string, { title: string; detail?: string }> = {
		BRUTE_FORCE: { title: 'bruteForceTitle', detail: 'bruteForceDetail' },
		NIGHT_OPS: { title: 'nightOpsTitle', detail: 'nightOpsDetail' },
		FAILED_OPS: { title: 'failedOpsTitle', detail: 'failedOpsDetail' },
		SENSITIVE_OPS: { title: 'sensitiveOpsTitle' },
	};

	const SEVERITY_STYLE: Record<string, { bar: string; tag: string }> = {
		HIGH: {
			bar: 'bg-destructive',
			tag: 'border-destructive/30 bg-destructive/10 text-[color:var(--gowind-danger-text)]',
		},
		MEDIUM: {
			bar: 'bg-warning',
			tag: 'border-warning/40 bg-warning/12 text-[color:var(--gowind-warning-text)]',
		},
		LOW: {
			bar: 'bg-primary',
			tag: 'border-primary/30 bg-primary/10 text-[color:var(--gowind-primary-text)]',
		},
	};

	function ta(key: string, params?: Record<string, string>): string {
		return t(`pages.dashboard.aiInsights.${key}`, params);
	}

	function renderAlertText(alert: AiInsightAlert, kind: 'title' | 'detail'): string {
		const keys = ALERT_I18N_KEY[alert.type ?? ''];
		const key = keys?.[kind];
		if (!key) return kind === 'detail' ? alert.facts?.detail ?? '' : '';
		const params: Record<string, string> = {};
		for (const [name, value] of Object.entries(alert.facts ?? {})) {
			params[name] = value ?? '';
		}
		return ta(key, params);
	}

	function severityStyle(severity?: string): { bar: string; tag: string } {
		return SEVERITY_STYLE[severity ?? ''] ?? SEVERITY_STYLE.LOW!;
	}

	async function generate(): Promise<void> {
		if (loading) return;
		loading = true;
		error = null;
		try {
			const resp = await apiClient.dashboardService.GetAiInsights({ lang: getLocale() });
			alerts = resp.alerts ?? [];
			summary = resp.summary ?? '';
		} catch (insightError) {
			console.error('[AiInsights] generate failed:', insightError);
			error = getErrorMsg(insightError);
		} finally {
			loading = false;
		}
	}
</script>

<section
	class="relative overflow-hidden rounded-xl border border-border bg-card p-5 shadow-card"
	aria-labelledby="ai-insights-heading"
>
	<div
		class="pointer-events-none absolute -top-10 -left-10 size-28 rounded-full opacity-70"
		style="background: radial-gradient(circle, color-mix(in srgb, hsl(var(--primary)) 12%, transparent) 0%, transparent 70%);"
		aria-hidden="true"
	></div>

	<div class="relative mb-4 flex flex-wrap items-center justify-between gap-3">
		<div class="flex min-w-0 items-center gap-3">
			<div class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-gowind-primary">
				<AppIcon name="shield-alert" size={18} />
			</div>
			<div class="min-w-0">
				<h2 id="ai-insights-heading" class="text-sm font-semibold text-gowind-primary">
					{ta('title')}
				</h2>
				<p class="mt-0.5 text-xs text-gowind-secondary">{ta('subtitle')}</p>
			</div>
		</div>
		<Button size="sm" onclick={generate} disabled={loading}>
			<AppIcon
				name={loading ? 'loader-circle' : 'search-code'}
				size={14}
				class={loading ? 'animate-spin motion-reduce:animate-none' : ''}
			/>
			{alerts !== null ? ta('rescan') : ta('scan')}
		</Button>
	</div>

	{#if error}
		<div
			class="relative mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-[color:var(--gowind-danger-text)]"
			role="alert"
		>
			<span>{error}</span>
			<Button variant="outline" size="sm" onclick={generate} disabled={loading}>
				{t('crud.retry', undefined, { ns: 'common' })}
			</Button>
		</div>
	{/if}

	{#if loading && alerts === null}
		<div class="relative flex flex-col gap-2.5" role="status" aria-busy="true">
			<span class="sr-only">{t('crud.loadingTitle', undefined, { ns: 'common' })}</span>
			{#each [0, 1, 2, 3] as index (index)}
				<span class="block h-4 rounded bg-muted {index === 3 ? 'w-2/3' : 'w-full'}" aria-hidden="true"></span>
			{/each}
		</div>
	{:else if alerts === null}
		<p class="relative text-xs leading-relaxed text-gowind-secondary">{ta('empty')}</p>
	{:else if alerts.length === 0}
		<p class="relative text-xs leading-relaxed text-gowind-secondary">{ta('noAnomaly')}</p>
	{:else}
		<div class="relative flex flex-col gap-3">
			{#each alerts as alert, index (index)}
				<div class="flex items-stretch gap-3 rounded-lg border border-border p-3">
					<span class="w-1 shrink-0 rounded-full {severityStyle(alert.severity).bar}" aria-hidden="true"></span>
					<div class="min-w-0">
						<div class="mb-0.5 flex flex-wrap items-center gap-2">
							<span class="inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-medium {severityStyle(alert.severity).tag}">
								{alert.severity}
							</span>
							<span class="text-sm font-medium text-gowind-primary">
								{renderAlertText(alert, 'title')}
							</span>
						</div>
						{#if ALERT_I18N_KEY[alert.type ?? '']?.detail}
							<div class="text-xs leading-relaxed text-gowind-secondary">
								{renderAlertText(alert, 'detail')}
							</div>
						{/if}
						{#if alert.items?.length}
							<div class="mt-1 space-y-0.5">
								{#each alert.items as item, itemIndex (itemIndex)}
									<div class="text-xs text-gowind-secondary">
										{item.createdAt} · {item.username} · {item.action} · {item.resourceType}
									</div>
								{/each}
							</div>
						{/if}
					</div>
				</div>
			{/each}
		</div>
		{#if summary}
			<div class="relative mt-3 border-t border-border pt-3">
				<p class="text-xs text-gowind-secondary">{ta('assessment')}</p>
				<p class="mt-1 text-sm leading-relaxed text-gowind-primary">{summary}</p>
			</div>
		{/if}
	{/if}
</section>

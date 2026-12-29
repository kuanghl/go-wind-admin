<script lang="ts">
	import AppIcon from '#lib/components/AppIcon.svelte';

	type StatTone = 'blue' | 'cyan' | 'violet' | 'emerald';

	let {
		title,
		value,
		icon,
		tone = 'blue',
		loading = false,
	}: {
		title: string;
		value?: number;
		icon: string;
		tone?: StatTone;
		loading?: boolean;
	} = $props();

	const TONE_STYLES: Record<
		StatTone,
		{ chipClass?: string; chipStyle?: string; glowStyle: string }
	> = {
		blue: {
			chipClass: 'bg-primary/10 text-gowind-primary',
			glowStyle:
				'radial-gradient(circle, color-mix(in srgb, hsl(var(--primary)) 12%, transparent) 0%, transparent 70%)',
		},
		cyan: {
			chipClass: 'bg-cyan-500/12 text-cyan-700 dark:text-cyan-400',
			glowStyle: 'radial-gradient(circle, rgba(6, 182, 212, 0.1) 0%, transparent 70%)',
		},
		violet: {
			chipClass: 'bg-violet-500/12 text-violet-600 dark:text-violet-400',
			glowStyle: 'radial-gradient(circle, rgba(139, 92, 246, 0.1) 0%, transparent 70%)',
		},
		emerald: {
			chipClass: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400',
			glowStyle: 'radial-gradient(circle, rgba(16, 185, 129, 0.1) 0%, transparent 70%)',
		},
	};

	const toneStyle = $derived(TONE_STYLES[tone]);
</script>

<div
	class="relative h-full overflow-hidden rounded-xl border border-border bg-card p-5 shadow-card"
	aria-busy={loading}
>
	<div
		class="pointer-events-none absolute -top-10 -left-10 size-28 rounded-full opacity-70"
		style="background: {toneStyle.glowStyle};"
		aria-hidden="true"
	></div>
	<div class="relative flex items-start justify-between gap-3">
		<div class="min-w-0 flex-1">
			<div class="mb-3 text-sm text-gowind-secondary">{title}</div>
			{#if loading}
				<span class="inline-block h-7 w-20 rounded bg-muted" aria-hidden="true"></span>
			{:else}
				<div class="text-[28px] leading-none font-semibold tracking-tight text-gowind-primary tabular-nums">
					{(value ?? 0).toLocaleString()}
				</div>
			{/if}
		</div>
		<div
			class="flex size-11 shrink-0 items-center justify-center rounded-lg {toneStyle.chipClass ?? ''}"
			aria-hidden="true"
		>
			<AppIcon name={icon} size={22} />
		</div>
	</div>
</div>

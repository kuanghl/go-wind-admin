<script lang="ts">
	import type { Snippet } from 'svelte';
	import { env } from '#lib/core/env.js';
	import { t, setLocale } from '#lib/core/i18n.svelte.js';
	import { preferences, setLocalePreference, setThemeMode } from '#lib/core/preferences.svelte.js';
	import AppIcon from '#lib/components/AppIcon.svelte';

	let { children }: { children: Snippet } = $props();

	const lt = (key: string) => t(key, undefined, { ns: 'login' });

	const brandPoints = $derived([
		{ icon: 'users', label: lt('brandPointIdentity') },
		{ icon: 'layers', label: lt('brandPointTenant') },
		{ icon: 'shield-check', label: lt('brandPointAudit') },
	]);

	function toggleTheme(event?: MouseEvent): void {
		const next = preferences.themeMode === 'dark' ? 'light' : 'dark';
		setThemeMode(
			next,
			event ? { x: event.clientX, y: event.clientY } : undefined,
		);
	}

	function toggleLocale(): void {
		const next = preferences.locale === 'zh-CN' ? 'en-US' : 'zh-CN';
		setLocale(next);
		setLocalePreference(next);
	}
</script>

<div class="relative flex min-h-dvh w-full items-center justify-center bg-background p-4 sm:p-6">
	<div class="absolute top-4 right-4 z-10 flex items-center gap-1.5 sm:top-6 sm:right-6">
		<button
			type="button"
			class="inline-flex size-11 items-center justify-center rounded-lg border border-border bg-card text-gowind-secondary transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:size-9"
			aria-label={lt('languageToggle')}
			title={lt('languageToggle')}
			onclick={toggleLocale}
		>
			<AppIcon name="languages" size={16} />
		</button>
		<button
			type="button"
			class="inline-flex size-11 items-center justify-center rounded-lg border border-border bg-card text-gowind-secondary transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:size-9"
			aria-label={lt('themeToggle')}
			title={lt('themeToggle')}
			onclick={(event) => toggleTheme(event)}
		>
			<AppIcon name={preferences.themeMode === 'dark' ? 'sun' : 'moon'} size={16} />
		</button>
	</div>

	<main
		class="grid w-full max-w-[960px] overflow-hidden rounded-[var(--gowind-radius-auth)] border border-border bg-card shadow-[0_20px_60px_rgba(15,23,42,0.1)] md:grid-cols-[1.05fr_1fr]"
	>
		<section
			class="relative hidden flex-col justify-between overflow-hidden p-8 text-white md:flex lg:p-10"
			style="background: linear-gradient(150deg, var(--brand-grad-deep) 0%, var(--brand-grad-mid) 52%, var(--brand-grad-light) 100%)"
			aria-label={env.appTitle}
		>
			<div class="relative flex items-center gap-3">
				<img
					src="/favicon.svg"
					alt=""
					width="40"
					height="40"
					class="size-10 rounded-xl bg-white/95 shadow-sm"
					aria-hidden="true"
				/>
				<span class="text-lg font-semibold tracking-tight">{env.appTitle}</span>
			</div>

			<div class="relative my-10 max-w-[360px]">
				<h2 class="text-[28px] leading-tight font-semibold tracking-tight">
					{lt('brandTagline')}
				</h2>
				<ul class="mt-8 flex flex-col gap-3.5">
					{#each brandPoints as point (point.icon)}
						<li class="flex items-center gap-3 text-sm text-white/90">
							<span class="flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/12">
								<AppIcon name={point.icon} size={16} />
							</span>
							<span>{point.label}</span>
						</li>
					{/each}
				</ul>
			</div>

			<div class="relative text-xs text-white/65">
				{env.appTitle} · {new Date().getFullYear()}
			</div>
		</section>

		<section class="flex flex-col justify-center p-5 sm:p-8 lg:p-10">
			<div class="mb-7 flex items-center gap-3 md:hidden">
				<img
					src="/favicon.svg"
					alt=""
					width="36"
					height="36"
					class="size-9 rounded-lg"
					aria-hidden="true"
				/>
				<div class="min-w-0">
					<div class="truncate text-base font-semibold tracking-tight text-gowind-primary">
						{env.appTitle}
					</div>
					<div class="truncate text-xs text-gowind-secondary">{lt('brandTagline')}</div>
				</div>
			</div>
			{@render children()}
		</section>
	</main>
</div>

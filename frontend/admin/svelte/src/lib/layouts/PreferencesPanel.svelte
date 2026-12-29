<script lang="ts">
	import { toast } from 'svelte-sonner';
	import * as Sheet from '#lib/components/ui/sheet/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import { uiState } from '#lib/stores/ui.svelte.js';
	import {
		ACCENT_PRESETS,
		PAGE_TRANSITION_NAMES,
		RADIUS_PRESETS,
		preferences,
		resetPreferences,
		setAccessMode,
		setAccentColor,
		setLocalePreference,
		setPageTransition,
		setPageTransitionName,
		setRadius,
		setThemeMode,
		type AccentColor,
		type AccessMode,
		type LocaleCode,
		type PageTransitionName,
		type RadiusPreset,
		type ThemeMode,
	} from '#lib/core/preferences.svelte.js';
	import { setLocale, t } from '#lib/core/i18n.svelte.js';
	import LayoutTab from './preferences/LayoutTab.svelte';

	type TabKey = 'appearance' | 'layout' | 'general';

	let activeTab = $state<TabKey>('appearance');

	const tp = (key: string) => t(`preferences.${key}`);

	const tabs = $derived<Array<{ value: TabKey; label: string; icon: string }>>([
		{ value: 'appearance', label: tp('tabAppearance'), icon: 'sun' },
		{ value: 'layout', label: tp('tabLayout'), icon: 'panel-left' },
		{ value: 'general', label: tp('tabGeneral'), icon: 'sliders-horizontal' },
	]);

	const themeOptions = $derived<Array<{ value: ThemeMode; label: string; desc: string; icon: string }>>([
		{ value: 'light', label: tp('light'), desc: tp('lightDesc'), icon: 'sun' },
		{ value: 'dark', label: tp('dark'), desc: tp('darkDesc'), icon: 'moon' },
		{ value: 'auto', label: tp('auto'), desc: tp('autoDesc'), icon: 'monitor' },
	]);

	const localeOptions: Array<{ value: LocaleCode; label: string; badge: string; tile: string }> = [
		{ value: 'zh-CN', label: t('layout.localeZh'), badge: '中', tile: 'bg-primary/10 text-primary' },
		{
			value: 'en-US',
			label: t('layout.localeEn'),
			badge: 'EN',
			tile: 'bg-sky-500/15 text-sky-700 dark:text-sky-400',
		},
	];

	const accessModeOptions = $derived<Array<{ value: AccessMode; label: string; desc: string; icon: string }>>([
		{ value: 'frontend', label: tp('accessFrontend'), desc: tp('accessFrontendDesc'), icon: 'route' },
		{ value: 'backend', label: tp('accessBackend'), desc: tp('accessBackendDesc'), icon: 'layout-dashboard' },
	]);

	const transitionOptions = $derived<Array<{ value: PageTransitionName; label: string; offset: string }>>(
		PAGE_TRANSITION_NAMES.map((value) => ({
			value,
			label: tp(`transitionStyles.${value.replace(/-([a-z])/g, (_, ch: string) => ch.toUpperCase())}`),
			offset:
				value === 'fade-slide'
					? '-translate-x-2'
					: value === 'fade-down'
						? '-translate-y-2'
						: value === 'fade-up'
							? 'translate-y-2'
							: '',
		})),
	);

	function chooseLocale(locale: LocaleCode): void {
		setLocale(locale);
		setLocalePreference(locale);
	}

	function handleReset(): void {
		resetPreferences();
		setLocale(preferences.locale);
		toast.success(tp('resetSuccess'));
	}

	function handleTabKeydown(event: KeyboardEvent, index: number): void {
		if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
		event.preventDefault();
		const offset = event.key === 'ArrowRight' ? 1 : -1;
		const next = tabs[(index + offset + tabs.length) % tabs.length];
		if (!next) return;
		activeTab = next.value;
		queueMicrotask(() => {
			document.getElementById(`pref-tab-${next.value}`)?.focus();
		});
	}
</script>

<Sheet.Root bind:open={uiState.preferencesOpen}>
	<Sheet.Content
		side="right"
		showCloseButton={false}
		style="width: min(100vw, 420px); max-width: 100vw;"
		class="gap-0 p-0"
	>
		<Sheet.Header class="flex flex-row items-center gap-3 space-y-0 border-b border-border px-4 py-3.5">
			<span class="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
				<AppIcon name="sliders-horizontal" size={18} />
			</span>
			<div class="min-w-0 flex-1">
				<Sheet.Title class="text-base font-semibold text-gowind-primary">
					{tp('title')}
				</Sheet.Title>
				<Sheet.Description class="mt-0.5 text-xs text-gowind-secondary">
					{tp('subtitle')}
				</Sheet.Description>
			</div>
			<button
				type="button"
				class="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-gowind-secondary transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:size-8"
				aria-label={tp('close')}
				title={tp('close')}
				onclick={() => (uiState.preferencesOpen = false)}
			>
				<AppIcon name="x" size={17} />
			</button>
		</Sheet.Header>

		<div class="border-b border-border px-4 py-3">
			<div class="flex gap-1 rounded-lg bg-muted p-1" role="tablist" aria-label={tp('title')}>
				{#each tabs as tab, index (tab.value)}
					<button
						type="button"
						id={`pref-tab-${tab.value}`}
						role="tab"
						aria-selected={activeTab === tab.value}
						aria-controls={`pref-panel-${tab.value}`}
						tabindex={activeTab === tab.value ? 0 : -1}
						class="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium transition-[background-color,color,box-shadow] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:min-h-8 {activeTab ===
						tab.value
							? 'bg-card text-primary shadow-sm'
							: 'text-gowind-secondary hover:text-foreground'}"
						onclick={() => (activeTab = tab.value)}
						onkeydown={(event) => handleTabKeydown(event, index)}
					>
						<AppIcon name={tab.icon} size={14} />
						{tab.label}
					</button>
				{/each}
			</div>
		</div>

		<div class="min-h-0 flex-1 overflow-y-auto px-4 py-4">
			{#if activeTab === 'appearance'}
				<div
					id="pref-panel-appearance"
					role="tabpanel"
					aria-labelledby="pref-tab-appearance"
					class="flex flex-col gap-5"
				>
					<section aria-labelledby="pref-theme-heading">
						<h3 id="pref-theme-heading" class="text-sm font-semibold text-gowind-primary">
							{tp('themeMode')}
						</h3>
						<p class="mt-0.5 text-xs text-gowind-secondary">{tp('themeModeDesc')}</p>
						<div class="mt-3 grid grid-cols-3 gap-2">
							{#each themeOptions as option (option.value)}
								<button
									type="button"
									aria-pressed={preferences.themeMode === option.value}
									class="relative flex flex-col gap-2 rounded-lg border p-2 text-left transition-[border-color,background-color,box-shadow] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none {preferences.themeMode ===
									option.value
										? 'border-primary bg-primary/5'
										: 'border-border hover:border-primary/40 hover:bg-muted/40'}"
									onclick={(event) =>
										setThemeMode(option.value, {
											x: event.clientX,
											y: event.clientY,
										})}
								>
									{#if option.value === 'light'}
										<div class="relative h-14 w-full overflow-hidden rounded-md border border-slate-200 bg-[#f4f7fb]" aria-hidden="true">
											<div class="absolute inset-y-1.5 left-1.5 flex w-4 flex-col gap-1 rounded-sm border border-slate-200 bg-white p-1">
												<span class="h-1 w-full rounded-full bg-primary"></span>
												<span class="h-1 w-full rounded-sm bg-slate-200"></span>
												<span class="h-1 w-2/3 rounded-sm bg-slate-200"></span>
											</div>
											<div class="absolute inset-y-1.5 right-1.5 left-[26px] flex flex-col gap-1">
												<span class="h-1.5 w-full rounded-sm bg-white shadow-sm"></span>
												<div class="grid flex-1 grid-cols-2 gap-1">
													<span class="rounded-sm bg-white shadow-sm"></span>
													<span class="rounded-sm bg-white shadow-sm"></span>
												</div>
											</div>
										</div>
									{:else if option.value === 'dark'}
										<div class="relative h-14 w-full overflow-hidden rounded-md border border-slate-700 bg-[#0b0f19]" aria-hidden="true">
											<div class="absolute inset-y-1.5 left-1.5 flex w-4 flex-col gap-1 rounded-sm border border-slate-700 bg-[#111827] p-1">
												<span class="h-1 w-full rounded-full bg-primary"></span>
												<span class="h-1 w-full rounded-sm bg-slate-700"></span>
												<span class="h-1 w-2/3 rounded-sm bg-slate-700"></span>
											</div>
											<div class="absolute inset-y-1.5 right-1.5 left-[26px] flex flex-col gap-1">
												<span class="h-1.5 w-full rounded-sm bg-[#111827]"></span>
												<div class="grid flex-1 grid-cols-2 gap-1">
													<span class="rounded-sm bg-[#111827]"></span>
													<span class="rounded-sm bg-[#111827]"></span>
												</div>
											</div>
										</div>
									{:else}
										<div class="relative h-14 w-full overflow-hidden rounded-md border border-border bg-[linear-gradient(135deg,#f4f7fb_49.5%,#0b0f19_50.5%)]" aria-hidden="true">
											<div class="absolute inset-y-1.5 left-1.5 flex w-4 flex-col gap-1 rounded-sm border border-white/40 bg-white/80 p-1">
												<span class="h-1 w-full rounded-full bg-primary"></span>
												<span class="h-1 w-full rounded-sm bg-slate-300/80"></span>
											</div>
										</div>
									{/if}
									<span class="flex items-center gap-1 text-xs font-medium text-gowind-regular">
										<AppIcon name={option.icon} size={12} />
										{option.label}
									</span>
									<span class="text-[11px] leading-snug text-gowind-secondary">{option.desc}</span>
									{#if preferences.themeMode === option.value}
										<span class="absolute top-2.5 right-2.5 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
											<AppIcon name="check" size={10} />
										</span>
									{/if}
								</button>
							{/each}
						</div>
					</section>

					<section aria-labelledby="pref-accent-heading" class="border-t border-border pt-4">
						<h3 id="pref-accent-heading" class="text-sm font-semibold text-gowind-primary">
							{tp('accent')}
						</h3>
						<p class="mt-0.5 text-xs text-gowind-secondary">{tp('accentDesc')}</p>
						<div class="mt-3 grid grid-cols-4 gap-2">
							{#each ACCENT_PRESETS as preset (preset.value)}
								<button
									type="button"
									aria-pressed={preferences.accentColor === preset.value}
									class="flex min-h-11 flex-col items-center gap-1.5 rounded-lg border p-2 transition-[border-color,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none {preferences.accentColor ===
									preset.value
										? 'border-primary bg-primary/5'
										: 'border-border hover:border-primary/40 hover:bg-muted/40'}"
									onclick={() => setAccentColor(preset.value as AccentColor)}
								>
									<span
										class="flex size-7 items-center justify-center rounded-full shadow-sm ring-2 ring-background"
										style="background-color: {preset.color}"
										aria-hidden="true"
									>
										{#if preferences.accentColor === preset.value}
											<span class="text-white"><AppIcon name="check" size={13} /></span>
										{/if}
									</span>
									<span class="w-full truncate text-center text-[11px] text-gowind-secondary">
										{tp(`accentColor.${preset.value}`)}
									</span>
								</button>
							{/each}
						</div>
					</section>

					<section aria-labelledby="pref-radius-heading" class="border-t border-border pt-4">
						<h3 id="pref-radius-heading" class="text-sm font-semibold text-gowind-primary">
							{tp('radius')}
						</h3>
						<p class="mt-0.5 text-xs text-gowind-secondary">{tp('radiusDesc')}</p>
						<div class="mt-3 grid grid-cols-4 gap-2">
							{#each RADIUS_PRESETS as value (value)}
								<button
									type="button"
									aria-pressed={preferences.radius === value}
									class="flex min-h-11 flex-col items-center gap-1.5 rounded-lg border p-2 transition-[border-color,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none {preferences.radius ===
									value
										? 'border-primary bg-primary/5'
										: 'border-border hover:border-primary/40 hover:bg-muted/40'}"
									onclick={() => setRadius(value as RadiusPreset)}
								>
									<span
										class="flex size-7 items-center justify-center border-2 border-primary/50 bg-primary/10"
										style="border-radius: {value}rem"
										aria-hidden="true"
									></span>
									<span class="text-[11px] text-gowind-secondary">{value}rem</span>
								</button>
							{/each}
						</div>
					</section>

					<section aria-labelledby="pref-preview-heading" class="border-t border-border pt-4">
						<div class="flex items-baseline justify-between gap-2">
							<h3 id="pref-preview-heading" class="text-sm font-semibold text-gowind-primary">
								{tp('preview')}
							</h3>
							<span class="text-[11px] text-gowind-secondary">{tp('previewHint')}</span>
						</div>
						<div
							class="mt-3 rounded-xl border border-border bg-card p-4 shadow-card"
							role="img"
							aria-label={tp('previewHint')}
						>
							<div class="flex flex-wrap items-center gap-2" aria-hidden="true">
								<span class="rounded-lg bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground">
									{tp('previewPrimary')}
								</span>
								<span class="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground">
									{tp('previewSecondary')}
								</span>
								<span class="inline-flex items-center gap-1 rounded-full bg-[color-mix(in_oklch,hsl(var(--success))_16%,transparent)] px-2.5 py-1 text-[11px] font-medium text-[color:var(--gowind-success-text)]">
									{tp('previewStatus')}
								</span>
							</div>
							<span
								class="mt-3 flex h-9 items-center rounded-lg border border-input bg-background px-3 text-xs text-gowind-secondary"
								aria-hidden="true"
							>
								{tp('previewInput')}
							</span>
						</div>
					</section>
				</div>
			{:else if activeTab === 'layout'}
				<div
					id="pref-panel-layout"
					role="tabpanel"
					aria-labelledby="pref-tab-layout"
				>
					<LayoutTab />
				</div>
		{:else}
				<div
					id="pref-panel-general"
					role="tabpanel"
					aria-labelledby="pref-tab-general"
					class="flex flex-col gap-5"
				>
					<section aria-labelledby="pref-language-heading">
						<h3 id="pref-language-heading" class="text-sm font-semibold text-gowind-primary">
							{tp('language')}
						</h3>
						<p class="mt-0.5 text-xs text-gowind-secondary">{tp('languageDesc')}</p>
						<div class="mt-3 grid grid-cols-2 gap-2">
							{#each localeOptions as option (option.value)}
								<button
									type="button"
									aria-pressed={preferences.locale === option.value}
									class="flex min-h-11 items-center gap-2.5 rounded-lg border p-2.5 text-left transition-[border-color,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none {preferences.locale ===
									option.value
										? 'border-primary bg-primary/5'
										: 'border-border hover:border-primary/40 hover:bg-muted/40'}"
									onclick={() => chooseLocale(option.value)}
								>
									<span class="flex size-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold {option.tile}">
										{option.badge}
									</span>
									<span class="truncate text-xs font-medium text-gowind-regular">{option.label}</span>
									{#if preferences.locale === option.value}
										<span class="ml-auto flex size-4 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
											<AppIcon name="check" size={10} />
										</span>
									{/if}
								</button>
							{/each}
						</div>
					</section>

					<section aria-labelledby="pref-access-heading" class="border-t border-border pt-4">
						<h3 id="pref-access-heading" class="text-sm font-semibold text-gowind-primary">
							{tp('accessMode')}
						</h3>
						<p class="mt-0.5 text-xs text-gowind-secondary">{tp('accessModeDesc')}</p>
						<div class="mt-3 grid grid-cols-2 gap-2">
							{#each accessModeOptions as option (option.value)}
								<button
									type="button"
									aria-pressed={preferences.accessMode === option.value}
									class="flex flex-col gap-2 rounded-lg border p-2.5 text-left transition-[border-color,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none {preferences.accessMode ===
									option.value
										? 'border-primary bg-primary/5'
										: 'border-border hover:border-primary/40 hover:bg-muted/40'}"
									onclick={() => setAccessMode(option.value)}
								>
									<div class="flex items-center gap-2">
										<span class="flex size-7 shrink-0 items-center justify-center rounded-md {preferences.accessMode ===
										option.value
											? 'bg-primary text-primary-foreground'
											: 'bg-primary/10 text-primary'}">
											<AppIcon name={option.icon} size={14} />
										</span>
										<span class="text-xs font-medium text-gowind-regular">{option.label}</span>
										{#if preferences.accessMode === option.value}
											<span class="ml-auto flex size-4 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
												<AppIcon name="check" size={10} />
											</span>
										{/if}
									</div>
									<span class="text-[11px] leading-snug text-gowind-secondary">{option.desc}</span>
								</button>
							{/each}
						</div>
					</section>

					<section aria-labelledby="pref-transition-heading" class="border-t border-border pt-4">
						<h3 id="pref-transition-heading" class="text-sm font-semibold text-gowind-primary">
							{tp('pageTransition')}
						</h3>
						<p class="mt-0.5 text-xs text-gowind-secondary">{tp('pageTransitionDesc')}</p>
						<div class="mt-3 flex items-center justify-between gap-3 rounded-lg border border-border bg-background/60 px-3 py-2.5">
							<div class="min-w-0">
								<div class="text-xs font-medium text-gowind-regular">
									{preferences.pageTransition ? tp('pageTransitionOn') : tp('pageTransitionOff')}
								</div>
								<div class="mt-0.5 text-[11px] leading-snug text-gowind-secondary">
									{tp('pageTransitionDesc')}
								</div>
							</div>
							<button
								type="button"
								role="switch"
								aria-checked={preferences.pageTransition}
								aria-label={tp('pageTransition')}
								class="relative inline-flex h-11 w-14 shrink-0 items-center rounded-full px-1 transition-colors duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:h-6 sm:w-10 {preferences.pageTransition
									? 'bg-primary'
									: 'bg-input'}"
								onclick={() => setPageTransition(!preferences.pageTransition)}
							>
								<span
									class="inline-block size-5 rounded-full bg-background shadow transition-transform duration-150 ease-out sm:size-4 {preferences.pageTransition
										? 'translate-x-5 sm:translate-x-[18px]'
										: 'translate-x-0.5'}"
								></span>
							</button>
						</div>
						<div class="mt-3">
							<div class="text-xs font-medium text-gowind-regular">{tp('transitionStyle')}</div>
							<div class="mt-0.5 text-[11px] leading-snug text-gowind-secondary">
								{tp('transitionStyleDesc')}
							</div>
							<div class="mt-2 grid grid-cols-2 gap-2 {preferences.pageTransition ? '' : 'opacity-50'}">
								{#each transitionOptions as option (option.value)}
									<button
										type="button"
										aria-pressed={preferences.pageTransitionName === option.value}
										disabled={!preferences.pageTransition}
										class="flex flex-col gap-1.5 rounded-lg border p-2 text-left transition-[border-color,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed {preferences.pageTransitionName ===
										option.value
											? 'border-primary bg-primary/5'
											: 'border-border hover:border-primary/40 hover:bg-muted/40'}"
										onclick={() => setPageTransitionName(option.value)}
									>
										<span class="flex h-10 w-full items-center justify-center overflow-hidden rounded-md border border-border bg-background" aria-hidden="true">
											<span class="flex h-7 w-16 items-center justify-center rounded-md border border-primary/25 bg-primary/10 {option.offset}">
												<span class="h-1 w-8 rounded-sm bg-primary/50"></span>
											</span>
										</span>
										<span class="text-[11px] font-medium text-gowind-regular">{option.label}</span>
									</button>
								{/each}
							</div>
						</div>
					</section>
				</div>
			{/if}
		</div>

		<div class="flex items-center justify-between gap-3 border-t border-border px-4 py-3">
			<span class="text-[11px] text-gowind-secondary">{tp('subtitle')}</span>
			<Button variant="outline" size="sm" onclick={handleReset}>
				<AppIcon name="refresh-cw" size={13} />
				{tp('reset')}
			</Button>
		</div>
	</Sheet.Content>
</Sheet.Root>

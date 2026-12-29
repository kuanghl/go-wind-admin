<script lang="ts">
	import * as Sheet from '#lib/components/ui/sheet/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { uiState } from '#lib/stores/ui.svelte.js';
	import {
		preferences,
		setAccessMode,
		setLocalePreference,
		setPageTransition,
		setThemeMode,
		type ThemeMode,
		type AccessMode,
		type LocaleCode,
	} from '#lib/core/preferences.svelte.js';
	import { setLocale, t } from '#lib/core/i18n.svelte.js';

	const themeOptions: { value: ThemeMode; labelKey: string }[] = [
		{ value: 'light', labelKey: 'layout.light' },
		{ value: 'dark', labelKey: 'layout.dark' },
		{ value: 'auto', labelKey: 'layout.auto' },
	];

	const localeOptions: { value: LocaleCode; labelKey: string }[] = [
		{ value: 'zh-CN', labelKey: 'layout.localeZh' },
		{ value: 'en-US', labelKey: 'layout.localeEn' },
	];

	const accessModeOptions: { value: AccessMode; labelKey: string }[] = [
		{ value: 'frontend', labelKey: 'layout.frontend' },
		{ value: 'backend', labelKey: 'layout.backend' },
	];

	function chooseLocale(locale: LocaleCode): void {
		setLocale(locale);
		setLocalePreference(locale);
	}
</script>

<Sheet.Root bind:open={uiState.preferencesOpen}>
	<Sheet.Content side="right" class="w-[340px] max-w-[90vw] p-5">
		<Sheet.Header class="p-0">
			<Sheet.Title>{t('actions.settings')}</Sheet.Title>
		</Sheet.Header>
		<div class="flex flex-col gap-5 overflow-y-auto">
			<section class="flex flex-col gap-2">
				<h3 class="text-sm font-medium">{t('layout.theme')}</h3>
				<div class="flex gap-2">
					{#each themeOptions as option (option.value)}
						<Button
							variant={preferences.themeMode === option.value ? 'default' : 'outline'}
							size="sm"
							onclick={() => setThemeMode(option.value)}
						>
							{t(option.labelKey)}
						</Button>
					{/each}
				</div>
			</section>
			<section class="flex flex-col gap-2">
				<h3 class="text-sm font-medium">{t('layout.language')}</h3>
				<div class="flex gap-2">
					{#each localeOptions as option (option.value)}
						<Button
							variant={preferences.locale === option.value ? 'default' : 'outline'}
							size="sm"
							onclick={() => chooseLocale(option.value)}
						>
							{t(option.labelKey)}
						</Button>
					{/each}
				</div>
			</section>
			<section class="flex flex-col gap-2">
				<h3 class="text-sm font-medium">{t('layout.pageTransition')}</h3>
				<div class="flex gap-2">
					<Button
						variant={preferences.pageTransition ? 'default' : 'outline'}
						size="sm"
						onclick={() => setPageTransition(true)}
					>
						{t('layout.on')}
					</Button>
					<Button
						variant={!preferences.pageTransition ? 'default' : 'outline'}
						size="sm"
						onclick={() => setPageTransition(false)}
					>
						{t('layout.off')}
					</Button>
				</div>
			</section>
			<section class="flex flex-col gap-2">
				<h3 class="text-sm font-medium">{t('layout.accessMode')}</h3>
				<div class="flex gap-2">
					{#each accessModeOptions as option (option.value)}
						<Button
							variant={preferences.accessMode === option.value ? 'default' : 'outline'}
							size="sm"
							onclick={() => setAccessMode(option.value)}
						>
							{t(option.labelKey)}
						</Button>
					{/each}
				</div>
			</section>
		</div>
	</Sheet.Content>
</Sheet.Root>

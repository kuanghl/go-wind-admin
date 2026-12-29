<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import PreferenceSwitch from './PreferenceSwitch.svelte';
	import PreferenceSegmented from './PreferenceSegmented.svelte';
	import {
		PREFERENCES_POSITIONS,
		SIDEBAR_MAX_WIDTH,
		SIDEBAR_MIN_WIDTH,
		SIDEBAR_WIDTH_PRESETS,
		SIDEBAR_WIDTH_STEP,
		preferences,
		setLayout,
		setSidebarWidth,
		updatePreferences,
		type BreadcrumbStyleType,
		type ContentCompact,
		type LayoutMode,
		type MenuStyleType,
		type PreferencesPosition,
		type TabbarStyleType,
	} from '#lib/core/preferences.svelte.js';
	import { t } from '#lib/core/i18n.svelte.js';

	interface Option<T extends string> {
		value: T;
		label: string;
		icon?: string;
	}

	const tp = (key: string) => t(`preferences.${key}`);

	const layoutOptions = $derived<Array<Option<LayoutMode>>>([
		{ value: 'sidebar-nav', label: tp('layoutModes.sidebarNav') },
		{ value: 'sidebar-mixed-nav', label: tp('layoutModes.sidebarMixedNav') },
		{ value: 'header-nav', label: tp('layoutModes.headerNav') },
		{ value: 'mixed-nav', label: tp('layoutModes.mixedNav') },
		{ value: 'full-content', label: tp('layoutModes.fullContent') },
	]);

	const contentOptions = $derived<Array<Option<ContentCompact>>>([
		{ value: 'wide', label: tp('wide') },
		{ value: 'compact', label: tp('compact') },
	]);

	const menuStyleOptions = $derived<Array<Option<MenuStyleType>>>([
		{ value: 'rounded', label: tp('menuStyles.rounded') },
		{ value: 'plain', label: tp('menuStyles.plain') },
	]);

	const breadcrumbStyleOptions = $derived<Array<Option<BreadcrumbStyleType>>>([
		{ value: 'normal', label: tp('breadcrumbStyles.normal') },
		{ value: 'background', label: tp('breadcrumbStyles.background') },
	]);

	const tabbarStyleOptions = $derived<Array<Option<TabbarStyleType>>>([
		{ value: 'chrome', label: tp('tabbarStyles.chrome') },
		{ value: 'card', label: tp('tabbarStyles.card') },
		{ value: 'brisk', label: tp('tabbarStyles.brisk') },
		{ value: 'plain', label: tp('tabbarStyles.plain') },
	]);

	const positionOptions = $derived<Array<Option<PreferencesPosition>>>(
		PREFERENCES_POSITIONS.map((value) => ({
			value,
			label: tp(`positions.${value}`),
		})),
	);

	const isSidebarNav = $derived(preferences.layout === 'sidebar-nav');
	const isSidebarMixedNav = $derived(preferences.layout === 'sidebar-mixed-nav');
	const isHeaderNav = $derived(preferences.layout === 'header-nav');
	const isMixedNav = $derived(preferences.layout === 'mixed-nav');
	const isFullContent = $derived(preferences.layout === 'full-content');
	const isSideMode = $derived(isSidebarNav || isMixedNav || isSidebarMixedNav);
	const headerRequired = $derived(isHeaderNav || isMixedNav);
	const breadcrumbEnabled = $derived(
		!isFullContent && !isHeaderNav && !isMixedNav && preferences.headerEnable,
	);
	const copyrightDisabled = $derived(
		isFullContent || !preferences.footerEnable || !preferences.copyrightEnable,
	);
	const headerModeOptions = $derived<Array<Option<'fixed' | 'auto' | 'static'>>>([
		{ value: 'fixed', label: tp('headerModes.fixed') },
		{ value: 'auto', label: tp('headerModes.auto') },
		{ value: 'static', label: tp('headerModes.static') },
	]);

	function commitWidth(input: HTMLInputElement): void {
		const parsed = Number(input.value);
		if (Number.isFinite(parsed) && input.value.trim() !== '') {
			setSidebarWidth(parsed);
		}
		input.value = String(preferences.sidebarWidth);
	}
</script>

{#snippet layoutThumb(mode: LayoutMode)}
	<div
		class="flex h-14 w-full items-stretch gap-1 overflow-hidden rounded-md border border-border bg-background p-1.5"
		aria-hidden="true"
	>
		{#if mode === 'sidebar-nav'}
			<span class="h-full w-3 shrink-0 rounded-sm bg-primary/35"></span>
			<span class="flex min-w-0 flex-1 flex-col gap-1">
				<span class="h-1.5 w-full rounded-sm bg-muted-foreground/25"></span>
				<span class="grid min-h-0 flex-1 grid-cols-2 gap-1">
					<span class="rounded-sm bg-muted"></span>
					<span class="rounded-sm bg-muted"></span>
				</span>
			</span>
		{:else if mode === 'sidebar-mixed-nav'}
			<span class="h-full w-2 shrink-0 rounded-sm bg-primary/60"></span>
			<span class="h-full w-3 shrink-0 rounded-sm bg-primary/25"></span>
			<span class="flex min-w-0 flex-1 flex-col gap-1">
				<span class="h-1.5 w-full rounded-sm bg-muted-foreground/25"></span>
				<span class="grid min-h-0 flex-1 grid-cols-2 gap-1">
					<span class="rounded-sm bg-muted"></span>
					<span class="rounded-sm bg-muted"></span>
				</span>
			</span>
		{:else if mode === 'header-nav'}
			<span class="flex min-w-0 flex-1 flex-col gap-1">
				<span class="flex h-2.5 items-center gap-1 rounded-sm bg-primary/15 px-1">
					<span class="h-1 w-3 rounded-sm bg-primary/50"></span>
					<span class="h-1 w-3 rounded-sm bg-primary/30"></span>
					<span class="h-1 w-3 rounded-sm bg-primary/30"></span>
				</span>
				<span class="grid min-h-0 flex-1 grid-cols-2 gap-1">
					<span class="rounded-sm bg-muted"></span>
					<span class="rounded-sm bg-muted"></span>
				</span>
			</span>
		{:else if mode === 'mixed-nav'}
			<span class="flex min-w-0 flex-1 flex-col gap-1">
				<span class="flex h-2.5 items-center gap-1 rounded-sm bg-primary/15 px-1">
					<span class="h-1 w-4 rounded-sm bg-primary/50"></span>
					<span class="h-1 w-4 rounded-sm bg-primary/30"></span>
				</span>
				<span class="flex min-h-0 flex-1 gap-1">
					<span class="h-full w-2 shrink-0 rounded-sm bg-primary/25"></span>
					<span class="grid min-w-0 flex-1 grid-cols-2 gap-1">
						<span class="rounded-sm bg-muted"></span>
						<span class="rounded-sm bg-muted"></span>
					</span>
				</span>
			</span>
		{:else}
			<span class="grid min-w-0 flex-1 grid-cols-2 gap-1">
				<span class="rounded-sm bg-muted"></span>
				<span class="rounded-sm bg-muted"></span>
				<span class="col-span-2 rounded-sm bg-muted"></span>
			</span>
		{/if}
	</div>
{/snippet}

<div class="flex flex-col gap-5">
	<section aria-labelledby="pref-layout-mode-heading">
		<h3 id="pref-layout-mode-heading" class="text-sm font-semibold text-gowind-primary">
			{tp('layoutMode')}
		</h3>
		<p class="mt-0.5 text-xs text-gowind-secondary">{tp('layoutModeDesc')}</p>
		<div class="mt-3 grid grid-cols-2 gap-2">
			{#each layoutOptions as option (option.value)}
				<button
					type="button"
					aria-pressed={preferences.layout === option.value}
					class="relative flex flex-col gap-2 rounded-lg border p-2 text-left transition-[border-color,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none {option.value ===
					'full-content'
						? 'col-span-2'
						: ''} {preferences.layout === option.value
						? 'border-primary bg-primary/5'
						: 'border-border hover:border-primary/40 hover:bg-muted/40'}"
					onclick={() => setLayout(option.value)}
				>
					{@render layoutThumb(option.value)}
					<span class="text-xs font-medium text-gowind-regular">{option.label}</span>
					{#if preferences.layout === option.value}
						<span class="absolute top-2 right-2 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
							<AppIcon name="check" size={10} />
						</span>
					{/if}
				</button>
			{/each}
		</div>
	</section>

	<section aria-labelledby="pref-content-width-heading" class="border-t border-border pt-4">
		<h3 id="pref-content-width-heading" class="text-sm font-semibold text-gowind-primary">
			{tp('contentWidth')}
		</h3>
		<p class="mt-0.5 text-xs text-gowind-secondary">{tp('contentWidthDesc')}</p>
		<div class="mt-3 grid grid-cols-2 gap-2">
			{#each contentOptions as option (option.value)}
				<button
					type="button"
					aria-pressed={preferences.contentCompact === option.value}
					class="flex flex-col gap-2 rounded-lg border p-2.5 text-left transition-[border-color,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none {preferences.contentCompact ===
					option.value
						? 'border-primary bg-primary/5'
						: 'border-border hover:border-primary/40 hover:bg-muted/40'}"
					onclick={() => updatePreferences({ contentCompact: option.value })}
				>
					<div class="flex h-12 w-full items-center justify-center rounded-md border border-border bg-muted/40" aria-hidden="true">
						<span class="flex h-8 flex-col justify-center gap-1 rounded-sm border border-primary/40 bg-primary/10 p-1 {option.value === 'compact' ? 'w-10' : 'w-full'}">
							<span class="h-1.5 w-full rounded-sm bg-primary/60"></span>
							<span class="h-1 w-2/3 rounded-sm bg-muted-foreground/30"></span>
						</span>
					</div>
					<span class="text-xs font-medium text-gowind-regular">{option.label}</span>
					<span class="text-[11px] leading-snug text-gowind-secondary">
						{option.value === 'compact' ? tp('compactDesc') : tp('wideDesc')}
					</span>
				</button>
			{/each}
		</div>
	</section>

	<section aria-labelledby="pref-sidebar-layout-heading" class="border-t border-border pt-4">
		<h3 id="pref-sidebar-layout-heading" class="text-sm font-semibold text-gowind-primary">
			{tp('sidebar')}
		</h3>
		<p class="mt-0.5 text-xs text-gowind-secondary">{tp('sidebarHint')}</p>
		{#if !isSideMode}
			<p class="mt-2 rounded-md bg-muted/60 px-2.5 py-1.5 text-[11px] text-gowind-secondary">
				{tp('disabledByLayout')}
			</p>
		{/if}
		<div class="mt-3 flex flex-col gap-2 {!isSideMode ? 'opacity-50' : ''}">
			<PreferenceSwitch
				label={tp('showSidebar')}
				description={tp('showSidebarDesc')}
				checked={preferences.sidebarEnable}
				disabled={!isSideMode}
				onchange={(checked) => updatePreferences({ sidebarEnable: checked })}
			/>
			<PreferenceSwitch
				label={tp('sidebarCollapsed')}
				description={tp('sidebarDesc')}
				checked={preferences.sidebarCollapsed}
				disabled={!isSideMode || preferences.sidebarExpandOnHover}
				onchange={(checked) => updatePreferences({ sidebarCollapsed: checked })}
			/>
			<PreferenceSwitch
				label={tp('sidebarExpandOnHover')}
				description={tp('sidebarExpandOnHoverDesc')}
				checked={preferences.sidebarExpandOnHover}
				disabled={!isSideMode}
				onchange={(checked) => updatePreferences({ sidebarExpandOnHover: checked })}
			/>
			<div class="rounded-lg border border-border bg-background/60 px-3 py-2.5">
				<div class="flex items-center justify-between gap-3">
					<div class="min-w-0">
						<div class="text-xs font-medium text-gowind-regular">{tp('sidebarWidth')}</div>
						<div class="mt-0.5 text-[11px] leading-snug text-gowind-secondary">
							{tp('sidebarWidthDesc')}
						</div>
					</div>
					<div class="flex shrink-0 items-center gap-1">
						<Button
							variant="outline"
							size="icon-sm"
							aria-label={tp('sidebarWidthDecrease')}
							title={tp('sidebarWidthDecrease')}
							disabled={!isSideMode || preferences.sidebarWidth <= SIDEBAR_MIN_WIDTH}
							onclick={() => setSidebarWidth(preferences.sidebarWidth - SIDEBAR_WIDTH_STEP)}
						>
							<AppIcon name="minus" size={13} />
						</Button>
						<Input
							type="number"
							min={SIDEBAR_MIN_WIDTH}
							max={SIDEBAR_MAX_WIDTH}
							step={SIDEBAR_WIDTH_STEP}
							value={preferences.sidebarWidth}
							disabled={!isSideMode}
							class="h-11 w-20 text-center sm:h-8"
							aria-label={tp('sidebarWidth')}
							onchange={(event) => commitWidth(event.currentTarget)}
						/>
						<Button
							variant="outline"
							size="icon-sm"
							aria-label={tp('sidebarWidthIncrease')}
							title={tp('sidebarWidthIncrease')}
							disabled={!isSideMode || preferences.sidebarWidth >= SIDEBAR_MAX_WIDTH}
							onclick={() => setSidebarWidth(preferences.sidebarWidth + SIDEBAR_WIDTH_STEP)}
						>
							<AppIcon name="plus" size={13} />
						</Button>
					</div>
				</div>
				<div class="mt-2.5 flex flex-wrap items-center gap-1.5">
					<span class="text-[11px] text-gowind-secondary">{tp('sidebarWidthPresets')}</span>
					{#each SIDEBAR_WIDTH_PRESETS as width (width)}
						<button
							type="button"
							disabled={!isSideMode}
							aria-pressed={preferences.sidebarWidth === width}
							class="min-h-8 rounded-md border px-2 text-[11px] transition-colors duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed {preferences.sidebarWidth ===
							width
								? 'border-primary bg-primary/10 text-gowind-primary'
								: 'border-border text-gowind-secondary hover:border-primary/40 hover:text-foreground'}"
							onclick={() => setSidebarWidth(width)}
						>
							{width}px
						</button>
					{/each}
				</div>
			</div>
		</div>
	</section>

	<section aria-labelledby="pref-header-layout-heading" class="border-t border-border pt-4">
		<h3 id="pref-header-layout-heading" class="text-sm font-semibold text-gowind-primary">
			{tp('header')}
		</h3>
		<p class="mt-0.5 text-xs text-gowind-secondary">{tp('headerHint')}</p>
		{#if isFullContent}
			<p class="mt-2 rounded-md bg-muted/60 px-2.5 py-1.5 text-[11px] text-gowind-secondary">
				{tp('disabledByLayout')}
			</p>
		{/if}
		<div class="mt-3 flex flex-col gap-2">
			<PreferenceSwitch
				label={tp('showHeader')}
				description={headerRequired ? tp('showHeaderRequired') : tp('showHeaderDesc')}
				checked={preferences.headerEnable || headerRequired}
				disabled={headerRequired || isFullContent}
				onchange={(checked) => updatePreferences({ headerEnable: checked })}
			/>
			<div class="rounded-lg border border-border bg-background/60 px-3 py-2.5">
				<div class="text-xs font-medium text-gowind-regular">{tp('headerMode')}</div>
				<div class="mt-0.5 text-[11px] leading-snug text-gowind-secondary">
					{tp('headerModeFixedDesc')}
				</div>
				<div class="mt-2 flex gap-1 rounded-lg bg-muted p-1 opacity-60" role="group" aria-label={tp('headerMode')} aria-disabled="true">
					{#each headerModeOptions as option (option.value)}
						<span
							class="flex min-h-8 flex-1 items-center justify-center rounded-md px-2 text-xs font-medium {option.value ===
							'fixed'
								? 'bg-card text-primary shadow-sm'
								: 'text-gowind-secondary'}"
						>
							{option.label}
						</span>
					{/each}
				</div>
			</div>
		</div>
	</section>

	<section aria-labelledby="pref-nav-layout-heading" class="border-t border-border pt-4">
		<h3 id="pref-nav-layout-heading" class="text-sm font-semibold text-gowind-primary">
			{tp('navigationMenu')}
		</h3>
		<p class="mt-0.5 text-xs text-gowind-secondary">{tp('navigationMenuDesc')}</p>
		<div class="mt-3 flex flex-col gap-2">
			<div class="rounded-lg border border-border bg-background/60 px-3 py-2.5">
				<div class="mb-2 text-xs font-medium text-gowind-regular">{tp('menuStyle')}</div>
				<PreferenceSegmented
					options={menuStyleOptions}
					value={preferences.menuStyle}
					label={tp('menuStyle')}
					onchange={(value) => updatePreferences({ menuStyle: value })}
				/>
			</div>
			<PreferenceSwitch
				label={tp('menuSplit')}
				description={!isMixedNav ? tp('menuSplitDisabled') : tp('menuSplitDesc')}
				checked={preferences.menuSplit}
				disabled={!isMixedNav}
				onchange={(checked) => updatePreferences({ menuSplit: checked })}
			/>
			<PreferenceSwitch
				label={tp('accordionMode')}
				description={tp('accordionModeDesc')}
				checked={preferences.menuAccordion}
				disabled={isHeaderNav || isFullContent}
				onchange={(checked) => updatePreferences({ menuAccordion: checked })}
			/>
		</div>
	</section>

	<section aria-labelledby="pref-breadcrumb-heading" class="border-t border-border pt-4">
		<h3 id="pref-breadcrumb-heading" class="text-sm font-semibold text-gowind-primary">
			{tp('breadcrumb')}
		</h3>
		<p class="mt-0.5 text-xs text-gowind-secondary">{tp('breadcrumbHint')}</p>
		{#if !breadcrumbEnabled}
			<p class="mt-2 rounded-md bg-muted/60 px-2.5 py-1.5 text-[11px] text-gowind-secondary">
				{tp('disabledByLayout')}
			</p>
		{/if}
		<div class="mt-3 flex flex-col gap-2 {!breadcrumbEnabled ? 'opacity-50' : ''}">
			<PreferenceSwitch
				label={tp('enableBreadcrumb')}
				description={tp('enableBreadcrumbDesc')}
				checked={preferences.breadcrumbEnable}
				disabled={!breadcrumbEnabled}
				onchange={(checked) => updatePreferences({ breadcrumbEnable: checked })}
			/>
			<PreferenceSwitch
				label={tp('hideWhenOnlyOne')}
				checked={preferences.breadcrumbHideOnlyOne}
				disabled={!breadcrumbEnabled || !preferences.breadcrumbEnable}
				onchange={(checked) => updatePreferences({ breadcrumbHideOnlyOne: checked })}
			/>
			<PreferenceSwitch
				label={tp('showBreadcrumbIcon')}
				checked={preferences.breadcrumbShowIcon}
				disabled={!breadcrumbEnabled || !preferences.breadcrumbEnable}
				onchange={(checked) => updatePreferences({ breadcrumbShowIcon: checked })}
			/>
			<PreferenceSwitch
				label={tp('showHomeButton')}
				checked={preferences.breadcrumbShowHome}
				disabled={!breadcrumbEnabled || !preferences.breadcrumbEnable}
				onchange={(checked) => updatePreferences({ breadcrumbShowHome: checked })}
			/>
			<div class="rounded-lg border border-border bg-background/60 px-3 py-2.5 {!breadcrumbEnabled || !preferences.breadcrumbEnable
				? 'opacity-50'
				: ''}">
				<div class="mb-2 text-xs font-medium text-gowind-regular">{tp('breadcrumbStyle')}</div>
				<PreferenceSegmented
					options={breadcrumbStyleOptions}
					value={preferences.breadcrumbStyle}
					label={tp('breadcrumbStyle')}
					disabled={!breadcrumbEnabled || !preferences.breadcrumbEnable}
					onchange={(value) => updatePreferences({ breadcrumbStyle: value })}
				/>
			</div>
		</div>
	</section>

	<section aria-labelledby="pref-tabbar-layout-heading" class="border-t border-border pt-4">
		<h3 id="pref-tabbar-layout-heading" class="text-sm font-semibold text-gowind-primary">
			{tp('tabsBar')}
		</h3>
		<p class="mt-0.5 text-xs text-gowind-secondary">{tp('tabsBarDesc')}</p>
		{#if isFullContent}
			<p class="mt-2 rounded-md bg-muted/60 px-2.5 py-1.5 text-[11px] text-gowind-secondary">
				{tp('disabledByLayout')}
			</p>
		{/if}
		<div class="mt-3 flex flex-col gap-2 {isFullContent ? 'opacity-50' : ''}">
			<PreferenceSwitch
				label={tp('showTabs')}
				description={tp('showTabsDesc')}
				checked={preferences.showTabs && !isFullContent}
				disabled={isFullContent}
				onchange={(checked) => updatePreferences({ showTabs: checked })}
			/>
			<PreferenceSwitch
				label={tp('persistTabs')}
				checked={preferences.tabbarPersist}
				disabled={isFullContent || !preferences.showTabs}
				onchange={(checked) => updatePreferences({ tabbarPersist: checked })}
			/>
			<PreferenceSwitch
				label={tp('draggableSort')}
				checked={preferences.tabbarDraggable}
				disabled={isFullContent || !preferences.showTabs}
				onchange={(checked) => updatePreferences({ tabbarDraggable: checked })}
			/>
			<PreferenceSwitch
				label={tp('showTabbarIcon')}
				checked={preferences.tabbarShowIcon}
				disabled={isFullContent || !preferences.showTabs}
				onchange={(checked) => updatePreferences({ tabbarShowIcon: checked })}
			/>
			<PreferenceSwitch
				label={tp('showMoreButton')}
				checked={preferences.tabbarShowMore}
				disabled={isFullContent || !preferences.showTabs}
				onchange={(checked) => updatePreferences({ tabbarShowMore: checked })}
			/>
			<PreferenceSwitch
				label={tp('showMaximizeButton')}
				checked={preferences.tabbarShowMaximize}
				disabled={isFullContent || !preferences.showTabs}
				onchange={(checked) => updatePreferences({ tabbarShowMaximize: checked })}
			/>
			<div class="rounded-lg border border-border bg-background/60 px-3 py-2.5 {isFullContent || !preferences.showTabs
				? 'opacity-50'
				: ''}">
				<div class="mb-2 text-xs font-medium text-gowind-regular">{tp('tabbarStyle')}</div>
				<div class="grid grid-cols-2 gap-2">
					{#each tabbarStyleOptions as option (option.value)}
						<button
							type="button"
							aria-pressed={preferences.tabbarStyle === option.value}
							disabled={isFullContent || !preferences.showTabs}
							class="flex flex-col gap-1.5 rounded-lg border p-2 text-left transition-[border-color,background-color] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed {preferences.tabbarStyle ===
							option.value
								? 'border-primary bg-primary/5'
								: 'border-border hover:border-primary/40 hover:bg-muted/40'}"
							onclick={() => updatePreferences({ tabbarStyle: option.value })}
						>
							<span class="flex h-7 w-full items-center gap-1 overflow-hidden rounded-md border border-border bg-background px-1" aria-hidden="true">
								{#if option.value === 'chrome'}
									<span class="flex h-4 w-9 items-center rounded-t-md bg-primary/15 px-1"><span class="h-1 w-4 rounded-sm bg-primary/50"></span></span>
									<span class="flex h-4 w-9 items-center px-1"><span class="h-1 w-4 rounded-sm bg-muted-foreground/30"></span></span>
								{:else if option.value === 'card'}
									<span class="flex h-4 w-9 items-center rounded-md border border-primary/30 bg-primary/10 px-1"><span class="h-1 w-4 rounded-sm bg-primary/50"></span></span>
									<span class="flex h-4 w-9 items-center rounded-md border border-border bg-card px-1"><span class="h-1 w-4 rounded-sm bg-muted-foreground/30"></span></span>
								{:else if option.value === 'brisk'}
									<span class="flex h-5 w-9 items-end border-b-2 border-primary px-1 pb-0.5"><span class="h-1 w-4 rounded-sm bg-primary/50"></span></span>
									<span class="flex h-5 w-9 items-end px-1 pb-0.5"><span class="h-1 w-4 rounded-sm bg-muted-foreground/30"></span></span>
								{:else}
									<span class="flex h-5 w-9 items-end border-b-2 border-primary px-1 pb-0.5"><span class="h-1 w-4 rounded-sm bg-primary/40"></span></span>
									<span class="flex h-5 w-9 items-end px-1 pb-0.5"><span class="h-1 w-4 rounded-sm bg-muted-foreground/30"></span></span>
								{/if}
							</span>
							<span class="text-[11px] font-medium text-gowind-regular">{option.label}</span>
						</button>
					{/each}
				</div>
			</div>
		</div>
	</section>

	<section aria-labelledby="pref-widgets-heading" class="border-t border-border pt-4">
		<h3 id="pref-widgets-heading" class="text-sm font-semibold text-gowind-primary">
			{tp('widgets')}
		</h3>
		<p class="mt-0.5 text-xs text-gowind-secondary">{tp('widgetsHint')}</p>
		<div class="mt-3 flex flex-col gap-2">
			<PreferenceSwitch
				label={tp('globalSearch')}
				checked={preferences.widgetGlobalSearch}
				onchange={(checked) => updatePreferences({ widgetGlobalSearch: checked })}
			/>
			<PreferenceSwitch
				label={tp('themeToggle')}
				checked={preferences.widgetThemeToggle}
				onchange={(checked) => updatePreferences({ widgetThemeToggle: checked })}
			/>
			<PreferenceSwitch
				label={tp('languageToggle')}
				checked={preferences.widgetLanguageToggle}
				onchange={(checked) => updatePreferences({ widgetLanguageToggle: checked })}
			/>
			<PreferenceSwitch
				label={tp('fullscreen')}
				checked={preferences.widgetFullscreen}
				onchange={(checked) => updatePreferences({ widgetFullscreen: checked })}
			/>
			<PreferenceSwitch
				label={tp('notification')}
				checked={preferences.widgetNotification}
				onchange={(checked) => updatePreferences({ widgetNotification: checked })}
			/>
			<PreferenceSwitch
				label={tp('lockScreenWidget')}
				checked={preferences.widgetLockScreen}
				onchange={(checked) => updatePreferences({ widgetLockScreen: checked })}
			/>
			<PreferenceSwitch
				label={tp('sidebarToggle')}
				checked={preferences.widgetSidebarToggle}
				onchange={(checked) => updatePreferences({ widgetSidebarToggle: checked })}
			/>
			<PreferenceSwitch
				label={tp('refresh')}
				checked={preferences.widgetRefresh}
				onchange={(checked) => updatePreferences({ widgetRefresh: checked })}
			/>
			<div class="rounded-lg border border-border bg-background/60 px-3 py-2.5">
				<div class="mb-2 text-xs font-medium text-gowind-regular">{tp('preferencesPosition')}</div>
				<PreferenceSegmented
					options={positionOptions}
					value={preferences.preferencesPosition}
					label={tp('preferencesPosition')}
					onchange={(value) => updatePreferences({ preferencesPosition: value })}
				/>
				<p class="mt-2 text-[11px] leading-snug text-gowind-secondary">
					{tp('preferencesShortcutHint')}
				</p>
			</div>
		</div>
	</section>

	<section aria-labelledby="pref-footer-heading" class="border-t border-border pt-4">
		<h3 id="pref-footer-heading" class="text-sm font-semibold text-gowind-primary">
			{tp('footer')}
		</h3>
		<p class="mt-0.5 text-xs text-gowind-secondary">{tp('footerHint')}</p>
		{#if isFullContent}
			<p class="mt-2 rounded-md bg-muted/60 px-2.5 py-1.5 text-[11px] text-gowind-secondary">
				{tp('disabledByLayout')}
			</p>
		{/if}
		<div class="mt-3 flex flex-col gap-2 {isFullContent ? 'opacity-50' : ''}">
			<PreferenceSwitch
				label={tp('showFooter')}
				checked={preferences.footerEnable}
				disabled={isFullContent}
				onchange={(checked) => updatePreferences({ footerEnable: checked })}
			/>
			<PreferenceSwitch
				label={tp('fixedAtBottom')}
				checked={preferences.footerFixed}
				disabled={isFullContent || !preferences.footerEnable}
				onchange={(checked) => updatePreferences({ footerFixed: checked })}
			/>
			<PreferenceSwitch
				label={tp('enableCopyright')}
				description={tp('enableCopyrightDesc')}
				checked={preferences.copyrightEnable}
				disabled={isFullContent || !preferences.footerEnable}
				onchange={(checked) => updatePreferences({ copyrightEnable: checked })}
			/>
			<div class="flex flex-col gap-2.5 rounded-lg border border-border bg-background/60 px-3 py-2.5 {copyrightDisabled
				? 'opacity-50'
				: ''}">
				<label class="flex flex-col gap-1">
					<span class="text-xs font-medium text-gowind-regular">{tp('companyName')}</span>
					<Input
						value={preferences.copyrightCompanyName}
						disabled={copyrightDisabled}
						class="h-11 sm:h-9"
						oninput={(event) =>
							updatePreferences({ copyrightCompanyName: event.currentTarget.value })}
					/>
				</label>
				<label class="flex flex-col gap-1">
					<span class="text-xs font-medium text-gowind-regular">{tp('companySite')}</span>
					<Input
						value={preferences.copyrightCompanySiteLink}
						disabled={copyrightDisabled}
						placeholder="https://"
						class="h-11 sm:h-9"
						oninput={(event) =>
							updatePreferences({ copyrightCompanySiteLink: event.currentTarget.value })}
					/>
				</label>
				<label class="flex flex-col gap-1">
					<span class="text-xs font-medium text-gowind-regular">{tp('date')}</span>
					<Input
						value={preferences.copyrightDate}
						disabled={copyrightDisabled}
						class="h-11 sm:h-9"
						oninput={(event) => updatePreferences({ copyrightDate: event.currentTarget.value })}
					/>
				</label>
				<label class="flex flex-col gap-1">
					<span class="text-xs font-medium text-gowind-regular">{tp('icpNumber')}</span>
					<Input
						value={preferences.copyrightIcp}
						disabled={copyrightDisabled}
						class="h-11 sm:h-9"
						oninput={(event) => updatePreferences({ copyrightIcp: event.currentTarget.value })}
					/>
				</label>
				<label class="flex flex-col gap-1">
					<span class="text-xs font-medium text-gowind-regular">{tp('icpLink')}</span>
					<Input
						value={preferences.copyrightIcpLink}
						disabled={copyrightDisabled}
						placeholder="https://"
						class="h-11 sm:h-9"
						oninput={(event) =>
							updatePreferences({ copyrightIcpLink: event.currentTarget.value })}
					/>
				</label>
			</div>
		</div>
	</section>
</div>

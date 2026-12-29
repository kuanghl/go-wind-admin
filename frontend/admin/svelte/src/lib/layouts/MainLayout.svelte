<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import type { MenuNode } from '#lib/router/access.js';
	import {
	preferences,
	setSidebarCollapsed,
	updatePreferences,
} from '#lib/core/preferences.svelte.js';
	import { env } from '#lib/core/env.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { uiState } from '#lib/stores/ui.svelte.js';
	import { pageRefreshState } from '#lib/stores/page-refresh.svelte.js';
	import * as Sheet from '#lib/components/ui/sheet/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import SiderMenu from './SiderMenu.svelte';
	import DualSidebar from './DualSidebar.svelte';
	import HeaderContent from './HeaderContent.svelte';
	import TenantSwitcher from './TenantSwitcher.svelte';
	import TabsBar from './TabsBar.svelte';
	import AppFooter from './AppFooter.svelte';
	import PreferencesPanel from './PreferencesPanel.svelte';
	import LockScreen from './LockScreen.svelte';
	import SiderControlPanel from './SiderControlPanel.svelte';

	let {
		menus,
		pageTitle,
		pageIcon,
		children,
	}: {
		menus: MenuNode[];
		pageTitle?: string;
		pageIcon?: string;
		children: Snippet;
	} = $props();

	const pathname = $derived(page.url.pathname);
	const layout = $derived(preferences.layout);
	const isSidebarNav = $derived(layout === 'sidebar-nav');
	const isSidebarMixedNav = $derived(layout === 'sidebar-mixed-nav');
	const isHeaderNav = $derived(layout === 'header-nav');
	const isMixedNav = $derived(layout === 'mixed-nav');
	const isFullContent = $derived(layout === 'full-content');

	function subtreeContains(item: MenuNode, target: string): boolean {
		if (item.fullPath === target) return true;
		return (item.children ?? []).some((child) => subtreeContains(child, target));
	}

	function findActiveTop(items: MenuNode[], target: string): MenuNode | undefined {
		return items.find(
			(item) => target === item.fullPath || target.startsWith(`${item.fullPath}/`) || subtreeContains(item, target),
		);
	}

	const activeTop = $derived(findActiveTop(menus, pathname));
	const secondaryItems = $derived(activeTop?.children ?? []);
	const mixedSideItems = $derived(preferences.menuSplit ? secondaryItems : menus);

	const showHeader = $derived(
		!isFullContent && (preferences.headerEnable || isHeaderNav || isMixedNav),
	);
	const showTabs = $derived(!isFullContent && preferences.showTabs);
	const showFooter = $derived(
		!isFullContent && preferences.footerEnable && preferences.copyrightEnable,
	);
	const showFloatingPreferences = $derived(
		preferences.preferencesPosition === 'fixed' ||
			(preferences.preferencesPosition === 'auto' && (!showHeader || isFullContent)),
	);
	const showSidebarBase = $derived(preferences.sidebarEnable);
	const showSidebarNav = $derived(isSidebarNav && showSidebarBase);
	const showDualSidebar = $derived(isSidebarMixedNav && showSidebarBase);
	const showMixedSidebar = $derived(
		isMixedNav && showSidebarBase && mixedSideItems.length > 0,
	);
	const sidebarWidth = $derived(
		preferences.sidebarCollapsed
			? 'var(--layout-sidebar-collapsed)'
			: `${preferences.sidebarWidth}px`,
	);
	let sidebarHovered = $state(false);
	const sidebarNavWidth = $derived(
		preferences.sidebarExpandOnHover
			? 'var(--layout-sidebar-collapsed)'
			: preferences.sidebarCollapsed
				? 'var(--layout-sidebar-collapsed)'
				: `${preferences.sidebarWidth}px`,
	);
	const sidebarOverlayWidth = $derived(
		sidebarHovered ? `${preferences.sidebarWidth}px` : 'var(--layout-sidebar-collapsed)',
	);
	const contentClass = $derived(
		preferences.contentCompact === 'compact'
			? 'mx-auto w-full max-w-[1200px]'
			: 'w-full',
	);

	$effect(() => {
		page.url.pathname;
		uiState.mobileNavOpen = false;
	});

	function handleGlobalKeydown(event: KeyboardEvent): void {
		if ((event.ctrlKey || event.metaKey) && event.key === ',') {
			event.preventDefault();
			uiState.preferencesOpen = !uiState.preferencesOpen;
		}
	}
</script>

<svelte:window onkeydown={handleGlobalKeydown} />

{#snippet brandBlock(collapsed: boolean)}
	<a
		href="/"
		class="flex min-w-0 items-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
		aria-label={env.appTitle}
	>
		<img src="/favicon.svg" alt="" width="28" height="28" class="size-7 shrink-0 rounded-lg" aria-hidden="true" />
		{#if !collapsed}
			<span class="truncate text-sm font-semibold tracking-tight text-gowind-primary">
				{env.appTitle}
			</span>
		{/if}
	</a>
{/snippet}

{#snippet headerBlock()}
	{#if showHeader}
		<header class="flex h-[var(--layout-topbar-height)] shrink-0 items-center border-b border-sidebar-border bg-card px-2 md:px-3">
			<HeaderContent {menus} {pageTitle} {pageIcon} />
		</header>
	{/if}
{/snippet}

{#snippet mainBody()}
	{#if showTabs}
		<TabsBar />
	{/if}
	<main id="main-content" class="min-h-0 flex-1 overflow-auto bg-background p-3 md:p-4">
		<div class="flex min-h-full flex-col">
			<div class="{contentClass} flex-1">
				{#key pageRefreshState.version}
					{@render children()}
				{/key}
			</div>
			{#if showFooter && !preferences.footerFixed}
				<div class="-mx-3 -mb-3 mt-4 md:-mx-4 md:-mb-4">
					<AppFooter />
				</div>
			{/if}
		</div>
	</main>
	{#if showFooter && preferences.footerFixed}
		<AppFooter />
	{/if}
{/snippet}

{#snippet sidebarAside()}
	{#if preferences.sidebarExpandOnHover}
		<div class="relative hidden h-full w-[var(--layout-sidebar-collapsed)] shrink-0 lg:block">
			<aside
				class="absolute inset-y-0 left-0 z-30 flex h-full flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 ease-out motion-reduce:transition-none {sidebarHovered
					? 'shadow-[8px_0_24px_rgba(0,0,0,0.12)] dark:shadow-[8px_0_24px_rgba(0,0,0,0.45)]'
					: ''}"
				style:width={sidebarOverlayWidth}
				aria-label={t('layout.mainNav')}
				onmouseenter={() => (sidebarHovered = true)}
				onmouseleave={() => (sidebarHovered = false)}
			>
				<div
					class="flex h-[var(--layout-topbar-height)] shrink-0 items-center gap-2 border-b border-sidebar-border {sidebarHovered
						? 'px-3'
						: 'justify-center px-2'}"
				>
					{@render brandBlock(!sidebarHovered)}
				</div>
				<div class="min-h-0 flex-1 overflow-y-auto py-2">
					<SiderMenu
						{menus}
						collapsed={!sidebarHovered}
						styleType={preferences.menuStyle}
						accordion={preferences.menuAccordion}
					/>
				</div>
				<SiderControlPanel
					collapsed={!sidebarHovered}
					expandOnHover={true}
					onToggleCollapse={() =>
						setSidebarCollapsed(!preferences.sidebarCollapsed)}
					onToggleExpandOnHover={() => {
						sidebarHovered = false;
						updatePreferences({ sidebarExpandOnHover: false });
					}}
				/>
			</aside>
		</div>
	{:else}
		<aside
			class="hidden h-full shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 ease-out motion-reduce:transition-none lg:flex"
			style:width={sidebarNavWidth}
			aria-label={t('layout.mainNav')}
		>
			<div
				class="flex h-[var(--layout-topbar-height)] shrink-0 items-center gap-2 border-b border-sidebar-border {preferences.sidebarCollapsed
					? 'justify-center px-2'
					: 'px-3'}"
			>
				{@render brandBlock(preferences.sidebarCollapsed)}
			</div>
			<div class="min-h-0 flex-1 overflow-y-auto py-2">
				<SiderMenu
					{menus}
					collapsed={preferences.sidebarCollapsed}
					styleType={preferences.menuStyle}
					accordion={preferences.menuAccordion}
				/>
			</div>
			<SiderControlPanel
				collapsed={preferences.sidebarCollapsed}
				expandOnHover={false}
				onToggleCollapse={() => setSidebarCollapsed(!preferences.sidebarCollapsed)}
				onToggleExpandOnHover={() => {
					sidebarHovered = false;
					updatePreferences({ sidebarExpandOnHover: true });
				}}
			/>
		</aside>
	{/if}
{/snippet}

<a
	href="#main-content"
	class="sr-only z-[100] rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
>
	{t('layout.skipToContent')}
</a>

<div class="flex h-screen w-full overflow-hidden bg-background">
	{#if !isFullContent}
		<Sheet.Root bind:open={uiState.mobileNavOpen}>
			<Sheet.Content
				side="left"
				showCloseButton={false}
				class="w-[min(86vw,280px)] max-w-[280px] gap-0 p-0"
			>
				<Sheet.Header class="flex flex-row items-center justify-between gap-2 space-y-0 border-b border-sidebar-border px-3 py-2">
					<Sheet.Title class="flex min-w-0 items-center gap-2 text-sm font-semibold tracking-tight text-gowind-primary">
						<img src="/favicon.svg" alt="" width="28" height="28" class="size-7 shrink-0 rounded-lg" aria-hidden="true" />
						<span class="truncate">{env.appTitle}</span>
					</Sheet.Title>
					<Sheet.Description class="sr-only">{t('layout.mobileNav')}</Sheet.Description>
					<button
						type="button"
						class="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-gowind-secondary transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
						aria-label={t('layout.closeMenu')}
						onclick={() => (uiState.mobileNavOpen = false)}
					>
						<AppIcon name="x" size={18} />
					</button>
				</Sheet.Header>
				<div class="empty:hidden border-b border-sidebar-border px-3 py-2">
					<TenantSwitcher />
				</div>
				<div class="min-h-0 flex-1 overflow-y-auto py-2">
					<SiderMenu
						{menus}
						collapsed={false}
						styleType={preferences.menuStyle}
						accordion={preferences.menuAccordion}
					/>
				</div>
			</Sheet.Content>
		</Sheet.Root>
	{/if}

	{#if isFullContent}
		<div class="flex min-w-0 flex-1 flex-col overflow-hidden">
			{@render headerBlock()}
			{@render mainBody()}
		</div>
	{:else if isMixedNav}
		<div class="flex min-w-0 flex-1 flex-col overflow-hidden">
			{@render headerBlock()}
			<div class="flex min-h-0 flex-1 overflow-hidden">
				{#if showMixedSidebar}
					<aside
						class="hidden h-full shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 ease-out motion-reduce:transition-none lg:flex"
						style:width={sidebarWidth}
						aria-label={t('layout.mainNav')}
					>
						<div class="min-h-0 flex-1 overflow-y-auto py-2">
							<SiderMenu
								menus={mixedSideItems}
								collapsed={preferences.sidebarCollapsed}
								styleType={preferences.menuStyle}
								accordion={preferences.menuAccordion}
							/>
						</div>
					</aside>
				{/if}
				<div class="flex min-w-0 flex-1 flex-col overflow-hidden">
					{@render mainBody()}
				</div>
			</div>
		</div>
	{:else}
		{#if showSidebarNav}
			{@render sidebarAside()}
		{/if}
		{#if showDualSidebar}
			<div class="hidden h-full shrink-0 lg:flex">
				<DualSidebar
					{menus}
					{activeTop}
					{secondaryItems}
					collapsed={preferences.sidebarCollapsed}
				/>
			</div>
		{/if}
		<div class="flex min-w-0 flex-1 flex-col overflow-hidden">
			{@render headerBlock()}
			{@render mainBody()}
		</div>
	{/if}

	{#if showFloatingPreferences}
		<button
			type="button"
			class="fixed right-5 bottom-5 z-40 flex size-11 items-center justify-center rounded-full border border-border bg-card text-gowind-regular shadow-lg transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
			aria-label={t('actions.settings')}
			title={t('actions.settings')}
			onclick={() => (uiState.preferencesOpen = true)}
		>
			<AppIcon name="settings" size={18} />
		</button>
	{/if}

	<PreferencesPanel />
	<LockScreen />
</div>

<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { toast } from 'svelte-sonner';
	import { SSE_EVENT } from '@go-wind/admin-core';
	import { getSseClient } from '#lib/core/sse.js';
	import { env } from '#lib/core/env.js';
	import { t, setLocale } from '#lib/core/i18n.svelte.js';
	import {
		preferences,
		setLocalePreference,
		setSidebarCollapsed,
		setThemeMode,
	} from '#lib/core/preferences.svelte.js';
	import { uiState } from '#lib/stores/ui.svelte.js';
	import { auth, logout } from '#lib/core/auth.svelte.js';
	import { lockScreen } from '#lib/stores/lock.svelte.js';
	import { refreshPage } from '#lib/stores/page-refresh.svelte.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import type { MenuNode } from '#lib/router/access.js';
	import TenantSwitcher from './TenantSwitcher.svelte';
	import LockScreenModal from './LockScreenModal.svelte';
	import TopMenu from './TopMenu.svelte';
	import Breadcrumb from './Breadcrumb.svelte';
	import GlobalSearch from './GlobalSearch.svelte';

	let {
		menus,
		pageTitle,
		pageIcon,
	}: {
		menus: MenuNode[];
		pageTitle?: string;
		pageIcon?: string;
	} = $props();

	let lockModalOpen = $state(false);
	let searchOpen = $state(false);
	let unreadCount = $state(0);
	let isFullscreen = $state(false);

	const layout = $derived(preferences.layout);
	const isSidebarLayout = $derived(layout === 'sidebar-nav' || layout === 'sidebar-mixed-nav');
	const isHeaderLayout = $derived(layout === 'header-nav' || layout === 'mixed-nav');
	const isFullContent = $derived(layout === 'full-content');
	const showBreadcrumb = $derived(
		isSidebarLayout &&
			preferences.headerEnable &&
			preferences.breadcrumbEnable &&
			!isFullContent,
	);
	const showSettingsGear = $derived(
		!isFullContent && preferences.preferencesPosition === 'auto',
	);

	const displayName = $derived(
		auth.userInfo?.nickname || auth.userInfo?.realname || auth.userInfo?.username || 'User',
	);

	const pathname = $derived(page.url.pathname);

	function toggleLocale(): void {
		const next = preferences.locale === 'zh-CN' ? 'en-US' : 'zh-CN';
		setLocale(next);
		setLocalePreference(next);
	}

	function toggleTheme(event?: MouseEvent): void {
		const next = preferences.themeMode === 'dark' ? 'light' : 'dark';
		setThemeMode(
			next,
			event ? { x: event.clientX, y: event.clientY } : undefined,
		);
	}

	function toggleFullscreen(): void {
		if (!document.fullscreenElement) {
			document.documentElement.requestFullscreen().catch((error) => {
				console.warn('[HeaderContent] request fullscreen failed:', error);
			});
		} else {
			document.exitFullscreen().catch((error) => {
				console.warn('[HeaderContent] exit fullscreen failed:', error);
			});
		}
	}

	function handleRefresh(): void {
		refreshPage(pathname);
	}

	async function handleLogout(): Promise<void> {
		await logout();
	}

	function handleWindowKeydown(event: KeyboardEvent): void {
		if (!preferences.widgetGlobalSearch) return;
		if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
			event.preventDefault();
			searchOpen = !searchOpen;
		}
	}

	onMount(() => {
		const client = getSseClient();
		const sseHandler = (data: unknown) => {
			unreadCount += 1;
			const title = (data as { title?: string } | null)?.title;
			toast.info(title || t('actions.operationSuccess', undefined, { ns: 'common' }));
		};
		client?.on(SSE_EVENT.Notification, sseHandler);

		const fullscreenHandler = () => {
			isFullscreen = !!document.fullscreenElement;
		};
		document.addEventListener('fullscreenchange', fullscreenHandler);
		fullscreenHandler();

		return () => {
			client?.off(SSE_EVENT.Notification, sseHandler);
			document.removeEventListener('fullscreenchange', fullscreenHandler);
		};
	});
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<div class="flex min-w-0 flex-1 items-center gap-2">
	<div class="flex min-w-0 flex-1 items-center gap-1.5 md:gap-2">
		<Button
			variant="ghost"
			size="icon-sm"
			class="shrink-0 lg:hidden"
			aria-label={t('layout.openMenu')}
			title={t('layout.openMenu')}
			aria-expanded={uiState.mobileNavOpen}
			onclick={() => (uiState.mobileNavOpen = true)}
		>
			<AppIcon name="menu" size={18} />
		</Button>

		{#if isSidebarLayout}
			{#if preferences.widgetSidebarToggle}
				<Button
					variant="ghost"
					size="icon-sm"
					class="hidden shrink-0 lg:inline-flex"
					aria-label={preferences.sidebarCollapsed ? t('layout.expand') : t('layout.collapse')}
					title={preferences.sidebarCollapsed ? t('layout.expand') : t('layout.collapse')}
					aria-expanded={!preferences.sidebarCollapsed}
					onclick={() => setSidebarCollapsed(!preferences.sidebarCollapsed)}
				>
					<AppIcon
						name={preferences.sidebarCollapsed ? 'panel-left-open' : 'panel-left-close'}
						size={16}
					/>
				</Button>
			{/if}
			<a
				href="/"
				class="flex min-w-0 shrink-0 items-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
				aria-label={env.appTitle}
			>
				<img src="/favicon.svg" alt="" width="28" height="28" class="size-7 shrink-0 rounded-lg" aria-hidden="true" />
				<span class="truncate text-sm font-semibold tracking-tight text-gowind-primary">
					{env.appTitle}
				</span>
			</a>
			{#if showBreadcrumb}
				<Breadcrumb {menus} {pageTitle} {pageIcon} />
			{/if}
		{:else if isHeaderLayout}
			<a
				href="/"
				class="flex min-w-0 shrink-0 items-center gap-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring"
				aria-label={env.appTitle}
			>
				<img src="/favicon.svg" alt="" width="28" height="28" class="size-7 shrink-0 rounded-lg" aria-hidden="true" />
				<span class="hidden max-w-[160px] truncate text-sm font-semibold tracking-tight text-gowind-primary sm:inline">
					{env.appTitle}
				</span>
			</a>
			<TopMenu {menus} mode={layout === 'mixed-nav' ? 'mixed' : 'header'} />
		{/if}

		{#if !isHeaderLayout}
			<div class="min-w-0 flex-1"></div>
		{/if}
	</div>

	<div class="flex shrink-0 items-center gap-1 md:gap-1.5">
		<div class="hidden lg:block">
			<TenantSwitcher />
		</div>

		{#if preferences.widgetGlobalSearch}
			<button
				type="button"
				class="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-border bg-muted/50 px-2 text-xs text-gowind-secondary transition-colors duration-150 ease-out hover:border-primary/30 hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:h-8 sm:min-w-0 sm:px-2.5"
				aria-label={t('layout.search')}
				title={t('layout.search')}
				aria-haspopup="dialog"
				aria-expanded={searchOpen}
				onclick={() => (searchOpen = true)}
			>
				<AppIcon name="search" size={14} />
				<span class="hidden md:inline">{t('layout.search')}</span>
				<kbd class="hidden rounded border border-border bg-background px-1.5 py-0.5 text-[10px] xl:inline-block">Ctrl K</kbd>
			</button>
		{/if}

		{#if preferences.widgetLanguageToggle}
			<Button
				variant="ghost"
				size="icon-sm"
				class="hidden shrink-0 md:inline-flex"
				aria-label={t('layout.language')}
				title={t('layout.language')}
				onclick={toggleLocale}
			>
				<AppIcon name="languages" size={16} />
			</Button>
		{/if}

		{#if preferences.widgetThemeToggle}
			<Button
				variant="ghost"
				size="icon-sm"
				class="shrink-0"
				aria-label={t('layout.theme')}
				title={t('layout.theme')}
				onclick={(event) => toggleTheme(event)}
			>
				<AppIcon name={preferences.themeMode === 'dark' ? 'sun' : 'moon'} size={16} />
			</Button>
		{/if}

		{#if preferences.widgetRefresh}
			<Button
				variant="ghost"
				size="icon-sm"
				class="hidden shrink-0 md:inline-flex"
				aria-label={t('layout.refresh')}
				title={t('layout.refresh')}
				onclick={handleRefresh}
			>
				<AppIcon name="refresh-cw" size={15} />
			</Button>
		{/if}

		{#if preferences.widgetFullscreen}
			<Button
				variant="ghost"
				size="icon-sm"
				class="hidden shrink-0 md:inline-flex"
				aria-label={isFullscreen ? t('layout.exitFullscreen') : t('layout.enterFullscreen')}
				title={isFullscreen ? t('layout.exitFullscreen') : t('layout.enterFullscreen')}
				onclick={toggleFullscreen}
			>
				<AppIcon name={isFullscreen ? 'minimize-2' : 'maximize-2'} size={15} />
			</Button>
		{/if}

		{#if preferences.widgetLockScreen}
			<Button
				variant="ghost"
				size="icon-sm"
				class="hidden shrink-0 md:inline-flex"
				aria-label={t('layout.lockScreen')}
				title={t('layout.lockScreen')}
				onclick={() => (lockModalOpen = true)}
			>
				<AppIcon name="lock" size={15} />
			</Button>
		{/if}

		{#if showSettingsGear}
			<Button
				variant="ghost"
				size="icon-sm"
				class="shrink-0"
				aria-label={t('actions.settings')}
				title={t('actions.settings')}
				onclick={() => (uiState.preferencesOpen = true)}
			>
				<AppIcon name="settings" size={16} />
			</Button>
		{/if}

		{#if preferences.widgetNotification}
			<Button
				variant="ghost"
				size="icon-sm"
				class="relative hidden shrink-0 sm:inline-flex"
				aria-label={t('layout.inbox')}
				title={t('layout.inbox')}
				onclick={() => {
					unreadCount = 0;
					void goto('/inbox');
				}}
			>
				<AppIcon name="bell" size={16} />
				{#if unreadCount > 0}
					<span
						class="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-medium text-white"
					>
						{unreadCount > 99 ? '99+' : unreadCount}
					</span>
				{/if}
			</Button>
		{/if}

		<DropdownMenu.Root>
			<DropdownMenu.Trigger>
				{#snippet child({ props })}
					<button
						{...props}
						class="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-1.5 py-1 text-sm text-gowind-regular transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:min-h-8"
						aria-label={displayName}
					>
						<span class="flex size-7 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
							{displayName.slice(0, 1).toUpperCase()}
						</span>
						<span class="hidden max-w-[120px] truncate sm:inline">{displayName}</span>
						<AppIcon name="chevron-down" size={14} class="hidden text-gowind-secondary sm:inline" />
					</button>
				{/snippet}
			</DropdownMenu.Trigger>
			<DropdownMenu.Content align="end" class="w-48">
				<DropdownMenu.Label>{auth.userInfo?.username ?? ''}</DropdownMenu.Label>
				<DropdownMenu.Separator />
				<DropdownMenu.Item onSelect={() => goto('/profile')}>
					<AppIcon name="user" size={14} />
					{t('actions.profile')}
				</DropdownMenu.Item>
				<DropdownMenu.Item onSelect={() => goto('/inbox')}>
					<AppIcon name="bell" size={14} />
					{t('layout.inbox')}
				</DropdownMenu.Item>
				{#if preferences.widgetLockScreen}
					<DropdownMenu.Item onSelect={() => (lockModalOpen = true)}>
						<AppIcon name="lock" size={14} />
						{t('actions.lockScreen')}
					</DropdownMenu.Item>
				{/if}
				<DropdownMenu.Separator />
				<DropdownMenu.Item variant="destructive" onSelect={handleLogout}>
					<AppIcon name="log-out" size={14} />
					{t('actions.logout')}
				</DropdownMenu.Item>
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	</div>
</div>

<LockScreenModal bind:open={lockModalOpen} onSubmit={(password) => lockScreen(password)} />
<GlobalSearch bind:open={searchOpen} {menus} />

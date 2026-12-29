<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { toast } from 'svelte-sonner';
	import { SSE_EVENT } from '@go-wind/admin-core';
	import { getSseClient } from '#lib/core/sse.js';
	import { t, setLocale } from '#lib/core/i18n.svelte.js';
	import { preferences, setThemeMode, setLocalePreference } from '#lib/core/preferences.svelte.js';
	import { uiState } from '#lib/stores/ui.svelte.js';
	import { auth, logout } from '#lib/core/auth.svelte.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import TenantSwitcher from './TenantSwitcher.svelte';
	import LockScreenModal from './LockScreenModal.svelte';
	import { lockScreen } from '#lib/stores/lock.svelte.js';

	let lockModalOpen = $state(false);
	let unreadCount = $state(0);

	const displayName = $derived(
		auth.userInfo?.nickname || auth.userInfo?.realname || auth.userInfo?.username || 'User',
	);

	function toggleLocale(): void {
		const next = preferences.locale === 'zh-CN' ? 'en-US' : 'zh-CN';
		setLocale(next);
		setLocalePreference(next);
	}

	function toggleTheme(): void {
		setThemeMode(preferences.themeMode === 'dark' ? 'light' : 'dark');
	}

	async function handleLogout(): Promise<void> {
		await logout();
	}

	onMount(() => {
		const client = getSseClient();
		if (!client) return;
		const handler = (data: unknown) => {
			unreadCount += 1;
			const title = (data as { title?: string } | null)?.title;
			toast.info(title || t('actions.operationSuccess', undefined, { ns: 'common' }));
		};
		client.on(SSE_EVENT.Notification, handler);
		return () => client.off(SSE_EVENT.Notification, handler);
	});
</script>

<div class="flex flex-1 items-center gap-2">
	<Button
		variant="ghost"
		size="icon-sm"
		aria-label={preferences.sidebarCollapsed ? t('layout.expand') : t('layout.collapse')}
		onclick={() => (preferences.sidebarCollapsed = !preferences.sidebarCollapsed)}
	>
		<AppIcon name={preferences.sidebarCollapsed ? 'panel-left-open' : 'panel-left-close'} size={16} />
	</Button>
	<div class="flex-1"></div>
	<TenantSwitcher />
	<Button variant="ghost" size="icon-sm" aria-label={t('layout.language')} onclick={toggleLocale}>
		<AppIcon name="languages" size={16} />
	</Button>
	<Button variant="ghost" size="icon-sm" aria-label={t('layout.theme')} onclick={toggleTheme}>
		<AppIcon name={preferences.themeMode === 'dark' ? 'sun' : 'moon'} size={16} />
	</Button>
	<Button
		variant="ghost"
		size="icon-sm"
		aria-label={t('actions.settings')}
		onclick={() => (uiState.preferencesOpen = true)}
	>
		<AppIcon name="settings" size={16} />
	</Button>
	<Button
		variant="ghost"
		size="icon-sm"
		class="relative"
		aria-label="Inbox"
		onclick={() => {
			unreadCount = 0;
			void goto('/inbox');
		}}
	>
		<AppIcon name="bell" size={16} />
		{#if unreadCount > 0}
			<span
				class="absolute -top-0.5 -right-0.5 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-destructive px-0.5 text-[9px] font-medium text-white"
			>
				{unreadCount > 99 ? '99+' : unreadCount}
			</span>
		{/if}
	</Button>
	<DropdownMenu.Root>
		<DropdownMenu.Trigger>
			{#snippet child({ props })}
				<button
					{...props}
					class="flex items-center gap-1.5 rounded-md px-2 py-1 text-sm text-gowind-regular hover:bg-muted"
				>
					<span class="flex size-6 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">
						{displayName.slice(0, 1).toUpperCase()}
					</span>
					<span class="max-w-[120px] truncate">{displayName}</span>
					<AppIcon name="chevron-down" size={14} />
				</button>
			{/snippet}
		</DropdownMenu.Trigger>
		<DropdownMenu.Content align="end" class="w-44">
			<DropdownMenu.Label>{auth.userInfo?.username ?? ''}</DropdownMenu.Label>
			<DropdownMenu.Separator />
			<DropdownMenu.Item onSelect={() => goto('/profile')}>
				<AppIcon name="user" size={14} />
				{t('actions.profile')}
			</DropdownMenu.Item>
			<DropdownMenu.Item onSelect={() => (lockModalOpen = true)}>
				<AppIcon name="lock" size={14} />
				{t('actions.lockScreen')}
			</DropdownMenu.Item>
			<DropdownMenu.Item variant="destructive" onSelect={handleLogout}>
				<AppIcon name="log-out" size={14} />
				{t('actions.logout')}
			</DropdownMenu.Item>
		</DropdownMenu.Content>
	</DropdownMenu.Root>
</div>

<LockScreenModal bind:open={lockModalOpen} onSubmit={(password) => lockScreen(password)} />

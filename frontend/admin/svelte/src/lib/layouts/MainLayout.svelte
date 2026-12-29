<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { MenuNode } from '#lib/router/access.js';
	import { preferences } from '#lib/core/preferences.svelte.js';
	import { env } from '#lib/core/env.js';
	import SiderMenu from './SiderMenu.svelte';
	import HeaderContent from './HeaderContent.svelte';
	import TabsBar from './TabsBar.svelte';
	import PreferencesPanel from './PreferencesPanel.svelte';
	import LockScreen from './LockScreen.svelte';

	let { menus, children }: { menus: MenuNode[]; children: Snippet } = $props();
</script>

<div class="flex h-screen w-full overflow-hidden bg-background">
	<aside
		class="flex h-full shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200"
		style:width={preferences.sidebarCollapsed
			? 'var(--layout-sidebar-collapsed)'
			: 'var(--layout-sidebar-width)'}
	>
		<div class="flex h-[var(--layout-topbar-height)] items-center gap-2 border-b border-sidebar-border px-3">
			<div
				class="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground"
			>
				G
			</div>
			{#if !preferences.sidebarCollapsed}
				<span class="truncate text-sm font-semibold">{env.appTitle}</span>
			{/if}
		</div>
		<div class="flex-1 overflow-y-auto py-2">
			<SiderMenu {menus} />
		</div>
	</aside>

	<div class="flex min-w-0 flex-1 flex-col">
		<header class="flex h-[var(--layout-topbar-height)] shrink-0 items-center border-b bg-card px-3">
			<HeaderContent />
		</header>
		<TabsBar />
		<main class="min-h-0 flex-1 overflow-auto p-4">
			{@render children()}
		</main>
	</div>

	<PreferencesPanel />
	<LockScreen />
</div>

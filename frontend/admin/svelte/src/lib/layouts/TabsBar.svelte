<script lang="ts">
	import { goto } from '$app/navigation';
	import { tabState, closeTab } from '#lib/stores/tabs.svelte.js';
	import { dropCachedPage } from '#lib/stores/keepalive.svelte.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import AppIcon from '#lib/components/AppIcon.svelte';

	function titleOf(title: string | undefined): string {
		return title ? t(title) : '';
	}

	function activate(path: string): void {
		if (path && path !== tabState.active) void goto(path);
	}

	function handleClose(path: string, event: MouseEvent): void {
		event.stopPropagation();
		const next = closeTab(path);
		dropCachedPage(path);
		if (next) void goto(next);
	}
</script>

<div
	class="flex h-[var(--layout-tabs-height)] shrink-0 items-center gap-1 overflow-x-auto border-b bg-card px-2"
	role="tablist"
>
	{#each tabState.tabs as tab (tab.path)}
		<div
			class="group flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs transition-colors {tabState.active ===
			tab.path
				? 'bg-accent font-medium text-primary'
				: 'text-gowind-secondary hover:bg-muted'}"
			role="tab"
			aria-selected={tabState.active === tab.path}
			tabindex="0"
			onclick={() => activate(tab.path)}
			onkeydown={(event) => {
				if (event.key === 'Enter' || event.key === ' ') activate(tab.path);
			}}
		>
			<span class="max-w-[150px] truncate">{titleOf(tab.title)}</span>
			{#if !tab.affix}
				<button
					type="button"
					class="rounded p-0.5 opacity-60 transition-opacity hover:bg-background hover:opacity-100"
					aria-label={t('actions.close')}
					onclick={(event) => handleClose(tab.path, event)}
				>
					<AppIcon name="x" size={12} />
				</button>
			{/if}
		</div>
	{/each}
</div>

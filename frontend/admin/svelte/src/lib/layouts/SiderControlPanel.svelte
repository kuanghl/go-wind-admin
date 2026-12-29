<script lang="ts">
	import AppIcon from '#lib/components/AppIcon.svelte';
	import { t } from '#lib/core/i18n.svelte.js';

	let {
		collapsed,
		expandOnHover,
		onToggleCollapse,
		onToggleExpandOnHover,
	}: {
		collapsed: boolean;
		expandOnHover: boolean;
		onToggleCollapse: () => void;
		onToggleExpandOnHover: () => void;
	} = $props();

	const tc = (key: string) => t(key, undefined, { ns: 'common' });
	const collapseLabel = $derived(collapsed ? tc('layout.expand') : tc('layout.collapse'));
	const pinLabel = $derived(
		expandOnHover ? tc('layout.switchToManual') : tc('layout.switchToAuto'),
	);
</script>

<div
	class="flex shrink-0 items-center border-t border-sidebar-border py-1.5 {collapsed
		? 'justify-center px-0'
		: 'justify-between px-2.5'}"
>
	<button
		type="button"
		class="flex size-8 items-center justify-center rounded-lg text-gowind-secondary transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
		aria-label={collapseLabel}
		title={collapseLabel}
		onclick={onToggleCollapse}
	>
		<AppIcon name={collapsed ? 'panel-left-open' : 'panel-left-close'} size={16} />
	</button>
	{#if !collapsed}
		<button
			type="button"
			class="flex size-8 items-center justify-center rounded-lg transition-colors duration-150 ease-out hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none {!expandOnHover
				? 'text-gowind-primary'
				: 'text-gowind-secondary hover:text-foreground'}"
			aria-label={pinLabel}
			aria-pressed={!expandOnHover}
			title={pinLabel}
			onclick={onToggleExpandOnHover}
		>
			<AppIcon name={expandOnHover ? 'pin-off' : 'pin'} size={15} />
		</button>
	{/if}
</div>

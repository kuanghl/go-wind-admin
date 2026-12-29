<script lang="ts">
	let {
		label,
		description = '',
		checked,
		disabled = false,
		onchange,
	}: {
		label: string;
		description?: string;
		checked: boolean;
		disabled?: boolean;
		onchange: (checked: boolean) => void;
	} = $props();
</script>

<button
	type="button"
	role="switch"
	aria-checked={checked}
	disabled={disabled}
	class="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg border border-border bg-background/60 px-3 py-2.5 text-left transition-colors duration-150 ease-out hover:border-primary/30 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-border sm:min-h-10"
	onclick={() => onchange(!checked)}
>
	<span class="min-w-0 flex-1">
		<span class="block text-xs font-medium text-gowind-regular">{label}</span>
		{#if description}
			<span class="mt-0.5 block text-[11px] leading-snug text-gowind-secondary">{description}</span>
		{/if}
	</span>
	<span
		class="relative inline-flex h-4 w-7 shrink-0 items-center rounded-full px-0.5 transition-colors duration-150 ease-out {checked
			? 'bg-primary'
			: 'bg-input'}"
		aria-hidden="true"
	>
		<span
			class="inline-block size-3 rounded-full bg-background shadow transition-transform duration-150 ease-out {checked
				? 'translate-x-3'
				: 'translate-x-0'}"
		></span>
	</span>
</button>

<script lang="ts" generics="T extends string">
	import AppIcon from '#lib/components/AppIcon.svelte';

	let {
		options,
		value,
		onchange,
		disabled = false,
		label,
	}: {
		options: Array<{ label: string; value: T; icon?: string }>;
		value: T;
		onchange: (value: T) => void;
		disabled?: boolean;
		label?: string;
	} = $props();
</script>

<div
	role="group"
	aria-label={label}
	class="flex gap-1 rounded-lg bg-muted p-1 {disabled ? 'opacity-50' : ''}"
>
	{#each options as option (option.value)}
		<button
			type="button"
			aria-pressed={value === option.value}
			disabled={disabled}
			class="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-md px-2 text-xs font-medium transition-[background-color,color,box-shadow] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed sm:min-h-8 {value ===
			option.value
				? 'bg-card text-primary shadow-sm'
				: 'text-gowind-secondary hover:text-foreground'}"
			onclick={() => onchange(option.value)}
		>
			{#if option.icon}
				<AppIcon name={option.icon} size={13} />
			{/if}
			<span class="truncate">{option.label}</span>
		</button>
	{/each}
</div>

<script lang="ts">
	import { getDictOptions, isDictLoading, loadDictType } from '#lib/core/dict.svelte.js';
	import { t } from '#lib/core/i18n.svelte.js';

	let {
		typeCode,
		value = $bindable(''),
		disabled = false,
		placeholder,
		id,
	}: {
		typeCode: string;
		value?: string;
		disabled?: boolean;
		placeholder?: string;
		id?: string;
	} = $props();

	$effect(() => {
		if (typeCode) void loadDictType(typeCode);
	});

	const options = $derived(getDictOptions(typeCode));
	const loading = $derived(isDictLoading(typeCode));
</script>

<select
	{id}
	class="h-11 w-full rounded-lg border border-input bg-background px-3 text-base text-foreground transition-colors duration-150 ease-out outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 md:h-9 md:text-sm"
	{disabled}
	bind:value
>
	<option value="">
		{placeholder ??
			(loading ? t('crud.loading', undefined, { ns: 'common' }) : t('crud.selectPlaceholder', undefined, { ns: 'common' }))}
	</option>
	{#each options as option (option.value)}
		<option value={option.value}>{option.label}</option>
	{/each}
</select>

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
	class="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
	{disabled}
	bind:value
>
	<option value="">
		{placeholder ??
			(loading ? t('crud.loading', undefined, { ns: 'common' }) : '—')}
	</option>
	{#each options as option (option.value)}
		<option value={option.value}>{option.label}</option>
	{/each}
</select>

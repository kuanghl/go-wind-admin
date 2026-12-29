<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { t } from '#lib/core/i18n.svelte.js';

	export interface SearchField {
		name: string;
		label?: string;
		placeholder?: string;
		type?: 'text' | 'select';
		options?: { label: string; value: string }[];
	}

	let {
		fields,
		values = $bindable<Record<string, string>>({}),
		loading = false,
		onSearch,
		onReset,
	}: {
		fields: SearchField[];
		values?: Record<string, string>;
		loading?: boolean;
		onSearch: () => void;
		onReset?: () => void;
	} = $props();

	function submit(event: SubmitEvent): void {
		event.preventDefault();
		onSearch();
	}
</script>

<form class="flex flex-wrap items-end gap-3" onsubmit={submit}>
	{#each fields as field (field.name)}
		<div class="flex min-w-[180px] flex-col gap-1">
			{#if field.label}
				<label class="text-xs text-gowind-secondary" for={`search-${field.name}`}>{field.label}</label>
			{/if}
			{#if field.type === 'select'}
				<select
					id={`search-${field.name}`}
					class="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
					bind:value={values[field.name]}
				>
					<option value="">—</option>
					{#each field.options ?? [] as option (option.value)}
						<option value={option.value}>{option.label}</option>
					{/each}
				</select>
			{:else}
				<Input
					id={`search-${field.name}`}
					placeholder={field.placeholder ?? t('crud.searchPlaceholder', undefined, { ns: 'common' })}
					bind:value={values[field.name]}
				/>
			{/if}
		</div>
	{/each}
	<div class="flex items-center gap-2">
		<Button type="submit" disabled={loading}>
			{t('actions.search', undefined, { ns: 'common' })}
		</Button>
		{#if onReset}
			<Button type="button" variant="outline" onclick={onReset} disabled={loading}>
				{t('actions.reset', undefined, { ns: 'common' })}
			</Button>
		{/if}
	</div>
</form>

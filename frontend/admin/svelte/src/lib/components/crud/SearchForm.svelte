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

<form
	class="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap"
	role="search"
	aria-label={t('crud.searchRegion', undefined, { ns: 'common' })}
	onsubmit={submit}
>
	{#each fields as field (field.name)}
		<div class="flex min-w-0 flex-col gap-1.5 lg:min-w-[180px] lg:flex-1 xl:max-w-[240px]">
			{#if field.label}
				<label
					class="text-xs font-medium text-gowind-regular"
					for={`search-${field.name}`}
				>
					{field.label}
				</label>
			{/if}
			{#if field.type === 'select'}
				<select
					id={`search-${field.name}`}
					class="h-11 w-full rounded-lg border border-input bg-background px-3 text-base text-foreground transition-colors duration-150 ease-out outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 md:h-9 md:text-sm"
					bind:value={values[field.name]}
				>
					<option value="">{t('layout.all', undefined, { ns: 'common' })}</option>
					{#each field.options ?? [] as option (option.value)}
						<option value={option.value}>{option.label}</option>
					{/each}
				</select>
			{:else}
				<Input
					id={`search-${field.name}`}
					class="h-11 rounded-lg md:h-9"
					placeholder={field.placeholder ?? t('crud.searchPlaceholder', undefined, { ns: 'common' })}
					bind:value={values[field.name]}
				/>
			{/if}
		</div>
	{/each}
	<div class="flex items-center gap-2 sm:col-span-2 lg:col-span-1 lg:pb-0">
		<Button type="submit" class="flex-1 lg:flex-none" disabled={loading}>
			{t('actions.search', undefined, { ns: 'common' })}
		</Button>
		{#if onReset}
			<Button type="button" variant="outline" class="flex-1 lg:flex-none" onclick={onReset} disabled={loading}>
				{t('actions.reset', undefined, { ns: 'common' })}
			</Button>
		{/if}
	</div>
</form>

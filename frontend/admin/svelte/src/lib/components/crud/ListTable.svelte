<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import StatusTag from './StatusTag.svelte';

	export interface TableColumn {
		key: string;
		label: string;
		width?: string;
		align?: 'left' | 'center' | 'right';
		formatter?: (row: Record<string, unknown>) => string;
		tag?: boolean;
		image?: boolean;
	}

	let {
		columns,
		rows,
		loading = false,
		total = 0,
		page = 1,
		pageSize = 10,
		actions,
		selectable = false,
		selectedRows = $bindable<Record<string, unknown>[]>([]),
		activeRowKey,
		rowKey = 'id',
		onRowClick,
		onPageChange,
		onPageSizeChange,
	}: {
		columns: TableColumn[];
		rows: Record<string, unknown>[];
		loading?: boolean;
		total?: number;
		page?: number;
		pageSize?: number;
		actions?: Snippet<[Record<string, unknown>]>;
		selectable?: boolean;
		selectedRows?: Record<string, unknown>[];
		activeRowKey?: string;
		rowKey?: string;
		onRowClick?: (row: Record<string, unknown>) => void;
		onPageChange?: (page: number) => void;
		onPageSizeChange?: (pageSize: number) => void;
	} = $props();

	const totalPages = $derived(Math.max(1, Math.ceil(total / pageSize)));
	const colSpan = $derived(columns.length + (actions ? 1 : 0) + (selectable ? 1 : 0));
	const allSelected = $derived(rows.length > 0 && selectedRows.length === rows.length);

	function toggleAll(checked: boolean): void {
		selectedRows = checked ? rows.slice() : [];
	}

	function toggleRow(row: Record<string, unknown>, checked: boolean): void {
		const exists = selectedRows.includes(row);
		if (checked && !exists) selectedRows = [...selectedRows, row];
		else if (!checked && exists) selectedRows = selectedRows.filter((item) => item !== row);
	}

	function cellText(column: TableColumn, row: Record<string, unknown>): string {
		if (column.formatter) return column.formatter(row);
		const value = row[column.key];
		if (value === null || value === undefined || value === '') return '—';
		return String(value);
	}
</script>

<div class="rounded-xl border bg-card shadow-card">
	<div class="overflow-x-auto">
		<table class="w-full border-collapse text-sm">
			<thead>
				<tr class="border-b bg-muted/40 text-left text-xs text-gowind-secondary">
					{#if selectable}
						<th class="w-[1%] px-3 py-2.5">
							<input
								type="checkbox"
								class="accent-[hsl(var(--primary))]"
								aria-label="select all"
								checked={allSelected}
								onchange={(event) => toggleAll((event.currentTarget as HTMLInputElement).checked)}
							/>
						</th>
					{/if}
					{#each columns as column (column.key)}
						<th
							class="px-3 py-2.5 font-medium whitespace-nowrap {column.align === 'right'
								? 'text-right'
								: column.align === 'center'
									? 'text-center'
									: ''}"
							style:width={column.width}
						>
							{column.label}
						</th>
					{/each}
					{#if actions}
						<th class="w-[1%] px-3 py-2.5 text-right font-medium whitespace-nowrap">
							{t('actions.more', undefined, { ns: 'common' })}
						</th>
					{/if}
				</tr>
			</thead>
			<tbody>
				{#if loading}
					<tr>
						<td colspan={colSpan} class="px-3 py-10 text-center text-gowind-secondary">
							{t('crud.loading', undefined, { ns: 'common' })}
						</td>
					</tr>
				{:else if rows.length === 0}
					<tr>
						<td colspan={colSpan} class="px-3 py-10 text-center text-gowind-secondary">
							{t('crud.noData', undefined, { ns: 'common' })}
						</td>
					</tr>
				{:else}
					{#each rows as row, index (`${String(row[rowKey] ?? '')}#${index}`)}
						<tr
							class="border-b transition-colors last:border-0 hover:bg-muted/50 {onRowClick
								? 'cursor-pointer'
								: ''} {activeRowKey !== undefined && String(row[rowKey] ?? '') === activeRowKey
								? 'bg-accent/60 hover:bg-accent/60'
								: ''}"
							onclick={(event) => {
								if (!onRowClick) return;
								const target = event.target as HTMLElement | null;
								if (target?.closest('button, a, input, select, textarea, label')) return;
								onRowClick(row);
							}}
							onkeydown={(event) => {
								if (!onRowClick || (event.key !== 'Enter' && event.key !== ' ')) return;
								if (event.target !== event.currentTarget) return;
								event.preventDefault();
								onRowClick(row);
							}}
							role={onRowClick ? 'button' : undefined}
							tabindex={onRowClick ? 0 : undefined}
						>
							{#if selectable}
								<td class="px-3 py-2.5">
									<input
										type="checkbox"
										class="accent-[hsl(var(--primary))]"
										aria-label="select row"
										checked={selectedRows.includes(row)}
										onchange={(event) =>
											toggleRow(row, (event.currentTarget as HTMLInputElement).checked)}
									/>
								</td>
							{/if}
							{#each columns as column (column.key)}
								<td
									class="px-3 py-2.5 {column.align === 'right'
										? 'text-right tabular-nums'
										: column.align === 'center'
											? 'text-center'
											: ''}"
								>
									{#if column.image}
										{#if row[column.key]}
											<img
												src={String(row[column.key])}
												alt=""
												class="h-11 w-[72px] rounded-md border object-cover"
											/>
										{:else}
											—
										{/if}
									{:else if column.tag}
										<StatusTag value={row[column.key]} />
									{:else}
										{cellText(column, row)}
									{/if}
								</td>
							{/each}
							{#if actions}
								<td class="px-3 py-2.5 text-right whitespace-nowrap">
									{@render actions(row)}
								</td>
							{/if}
						</tr>
					{/each}
				{/if}
			</tbody>
		</table>
	</div>

	<div
		class="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-xs text-gowind-secondary"
	>
		<span>{t('crud.total', { total }, { ns: 'common' })}</span>
		<div class="flex items-center gap-2">
			<Button
				variant="outline"
				size="sm"
				disabled={loading || page <= 1}
				onclick={() => onPageChange?.(page - 1)}
			>
				{t('crud.prevPage', undefined, { ns: 'common' })}
			</Button>
			<span>{page} / {totalPages}</span>
			<Button
				variant="outline"
				size="sm"
				disabled={loading || page >= totalPages}
				onclick={() => onPageChange?.(page + 1)}
			>
				{t('crud.nextPage', undefined, { ns: 'common' })}
			</Button>
			{#if onPageSizeChange}
				<select
					class="h-7 rounded-md border border-input bg-background px-2 text-xs"
					value={pageSize}
					onchange={(event) => onPageSizeChange(Number((event.currentTarget as HTMLSelectElement).value))}
				>
					{#each [10, 20, 50, 100] as size (size)}
						<option value={size}>{t('crud.pageSize', { size }, { ns: 'common' })}</option>
					{/each}
				</select>
			{/if}
		</div>
	</div>
</div>

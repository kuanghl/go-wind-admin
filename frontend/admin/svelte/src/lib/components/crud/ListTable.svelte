<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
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
		error = null,
		total = 0,
		page = 1,
		pageSize = 10,
		actions,
		selectable = false,
		selectedRows = $bindable<Record<string, unknown>[]>([]),
		activeRowKey,
		rowKey = 'id',
		emptyTitle,
		emptyDescription,
		emptyActionLabel,
		onEmptyAction,
		onRetry,
		onRowClick,
		onPageChange,
		onPageSizeChange,
	}: {
		columns: TableColumn[];
		rows: Record<string, unknown>[];
		loading?: boolean;
		error?: string | null;
		total?: number;
		page?: number;
		pageSize?: number;
		actions?: Snippet<[Record<string, unknown>]>;
		selectable?: boolean;
		selectedRows?: Record<string, unknown>[];
		activeRowKey?: string;
		rowKey?: string;
		emptyTitle?: string;
		emptyDescription?: string;
		emptyActionLabel?: string;
		onEmptyAction?: () => void;
		onRetry?: () => void;
		onRowClick?: (row: Record<string, unknown>) => void;
		onPageChange?: (page: number) => void;
		onPageSizeChange?: (pageSize: number) => void;
	} = $props();

	const totalPages = $derived(Math.max(1, Math.ceil(total / pageSize)));
	const colSpan = $derived(columns.length + (actions ? 1 : 0) + (selectable ? 1 : 0));
	const allSelected = $derived(rows.length > 0 && selectedRows.length === rows.length);
	const wideTable = $derived(columns.length > 3);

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
		if (value === null || value === undefined || value === '') return '-';
		return String(value);
	}
</script>

<div class="overflow-hidden rounded-xl border border-border bg-card shadow-card">
	{#if loading}
		<div class="flex flex-col items-center justify-center gap-2 px-4 py-16 text-center" role="status" aria-live="polite">
			<AppIcon name="loader-circle" size={22} class="animate-spin text-primary motion-reduce:animate-none" />
			<p class="text-sm font-medium text-gowind-primary">
				{t('crud.loadingTitle', undefined, { ns: 'common' })}
			</p>
			<p class="text-xs text-gowind-secondary">
				{t('crud.loadingDesc', undefined, { ns: 'common' })}
			</p>
		</div>
	{:else if error}
		<div class="flex flex-col items-center gap-2 px-4 py-14 text-center" role="alert">
			<AppIcon name="triangle-alert" size={24} class="text-[color:var(--gowind-danger-text)]" />
			<p class="text-sm font-medium text-gowind-primary">
				{t('crud.errorTitle', undefined, { ns: 'common' })}
			</p>
			<p class="max-w-md text-xs leading-relaxed text-gowind-secondary">{error}</p>
			{#if onRetry}
				<Button variant="outline" size="sm" class="mt-1" onclick={onRetry}>
					<AppIcon name="refresh-cw" size={13} />
					{t('crud.retry', undefined, { ns: 'common' })}
				</Button>
			{/if}
		</div>
	{:else if rows.length === 0}
		<div class="flex flex-col items-center gap-2 px-4 py-14 text-center">
			<AppIcon name="file-search" size={24} class="text-gowind-secondary" />
			<p class="text-sm font-medium text-gowind-primary">
				{emptyTitle ?? t('crud.emptyTitle', undefined, { ns: 'common' })}
			</p>
			<p class="max-w-md text-xs leading-relaxed text-gowind-secondary">
				{emptyDescription ?? t('crud.emptyDesc', undefined, { ns: 'common' })}
			</p>
			{#if emptyActionLabel && onEmptyAction}
				<Button variant="outline" size="sm" class="mt-1" onclick={onEmptyAction}>
					{emptyActionLabel}
				</Button>
			{/if}
		</div>
	{:else}
		<p class="px-4 pt-3 text-[11px] text-gowind-secondary md:hidden">
			{t('crud.scrollHint', undefined, { ns: 'common' })}
		</p>
		<!-- svelte-ignore a11y_no_noninteractive_tabindex: scrollable table region must be keyboard focusable -->
		<div
			class="overflow-x-auto overscroll-x-contain"
			tabindex="0"
			role="region"
			aria-label={t('crud.tableRegion', undefined, { ns: 'common' })}
		>
			<table class="w-full border-collapse text-left text-[13px] {wideTable ? 'min-w-[720px]' : ''}" aria-label={t('crud.tableRegion', undefined, { ns: 'common' })}>
				<thead class="bg-muted/50">
					<tr class="border-b border-border text-xs text-gowind-secondary">
						{#if selectable}
							<th class="w-[1%] px-4 py-3">
								<input
									type="checkbox"
									class="size-4 accent-[hsl(var(--primary))]"
									aria-label={t('crud.selectAll', undefined, { ns: 'common' })}
									checked={allSelected}
									onchange={(event) => toggleAll((event.currentTarget as HTMLInputElement).checked)}
								/>
							</th>
						{/if}
						{#each columns as column (column.key)}
							<th
								class="px-4 py-3 font-medium whitespace-nowrap {column.align === 'right'
									? 'text-right'
									: column.align === 'center'
										? 'text-center'
										: ''}"
								style:width={column.width}
								scope="col"
							>
								{column.label}
							</th>
						{/each}
						{#if actions}
							<th class="w-[1%] px-4 py-3 text-right font-medium whitespace-nowrap" scope="col">
								{t('actions.more', undefined, { ns: 'common' })}
							</th>
						{/if}
					</tr>
				</thead>
				<tbody>
					{#each rows as row, index (`${String(row[rowKey] ?? '')}#${index}`)}
						<tr
							class="border-t border-border/70 transition-colors duration-150 ease-out last:border-0 hover:bg-muted/40 {onRowClick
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
								<td class="px-4 py-3">
									<input
										type="checkbox"
										class="size-4 accent-[hsl(var(--primary))]"
										aria-label={t('crud.selectRow', undefined, { ns: 'common' })}
										checked={selectedRows.includes(row)}
										onchange={(event) =>
											toggleRow(row, (event.currentTarget as HTMLInputElement).checked)}
									/>
								</td>
							{/if}
							{#each columns as column (column.key)}
								<td
									class="px-4 py-3 align-middle {column.align === 'right'
										? 'text-right tabular-nums'
										: column.align === 'center'
											? 'text-center'
											: ''}"
								>
									{#if column.image}
										{#if row[column.key]}
											<img
												src={String(row[column.key])}
												alt={column.label}
												width="72"
												height="44"
												class="h-11 w-[72px] rounded-md border border-border object-cover"
											/>
										{:else}
											-
										{/if}
									{:else if column.tag}
										<StatusTag value={row[column.key]} />
									{:else}
										{cellText(column, row)}
									{/if}
								</td>
							{/each}
							{#if actions}
								<td class="px-4 py-3 text-right whitespace-nowrap">
									{@render actions(row)}
								</td>
							{/if}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}

	<div
		class="flex flex-wrap items-center justify-between gap-3 border-t border-border px-4 py-3 text-xs text-gowind-secondary"
	>
		<span>{t('crud.total', { total }, { ns: 'common' })}</span>
		<div class="flex flex-wrap items-center gap-2">
			<Button
				variant="outline"
				size="sm"
				disabled={loading || page <= 1}
				onclick={() => onPageChange?.(page - 1)}
			>
				{t('crud.prevPage', undefined, { ns: 'common' })}
			</Button>
			<span class="tabular-nums">
				{t('crud.pageInfo', { page, pages: totalPages }, { ns: 'common' })}
			</span>
			<Button
				variant="outline"
				size="sm"
				disabled={loading || page >= totalPages}
				onclick={() => onPageChange?.(page + 1)}
			>
				{t('crud.nextPage', undefined, { ns: 'common' })}
			</Button>
			{#if onPageSizeChange}
				<label class="flex items-center gap-1.5">
					<span class="sr-only">{t('crud.pageSizeLabel', undefined, { ns: 'common' })}</span>
					<select
						class="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
						value={pageSize}
						aria-label={t('crud.pageSizeLabel', undefined, { ns: 'common' })}
						onchange={(event) => onPageSizeChange(Number((event.currentTarget as HTMLSelectElement).value))}
					>
						{#each [10, 20, 50, 100] as size (size)}
							<option value={size}>{t('crud.pageSize', { size }, { ns: 'common' })}</option>
						{/each}
					</select>
				</label>
			{/if}
		</div>
	</div>
</div>

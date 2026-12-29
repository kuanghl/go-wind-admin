<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import type { TableColumn } from './ListTable.svelte';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';

	let {
		rows,
		columns,
		filename = 'export',
		disabled = false,
	}: {
		rows: Record<string, unknown>[];
		columns: TableColumn[];
		filename?: string;
		disabled?: boolean;
	} = $props();

	const tc = (key: string) => t(key, undefined, { ns: 'common' });

	function escapeCsv(value: unknown): string {
		const text = value === null || value === undefined ? '' : String(value);
		return `"${text.replaceAll('"', '""')}"`;
	}

	function exportCsv(): void {
		try {
			if (!rows.length) return;
			const header = columns.map((column) => escapeCsv(column.label)).join(',');
			const lines = rows.map((row) =>
				columns
					.map((column) => {
						const text = column.formatter
							? column.formatter(row)
							: (() => {
									const value = row[column.key];
									return value === null || value === undefined ? '' : String(value);
								})();
						return escapeCsv(text);
					})
					.join(','),
			);
			const csv = `\ufeff${[header, ...lines].join('\n')}`;
			const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
			const url = URL.createObjectURL(blob);
			const anchor = document.createElement('a');
			anchor.href = url;
			anchor.download = `${filename}.csv`;
			anchor.click();
			URL.revokeObjectURL(url);
			toast.success(tc('actions.export'));
		} catch (error) {
			console.error('[ExportButton] export failed:', error);
			toast.error(getErrorMsg(error));
		}
	}
</script>

<Button variant="outline" size="sm" onclick={exportCsv} disabled={disabled || rows.length === 0}>
	<AppIcon name="download" size={14} />
	{tc('actions.export')}
</Button>

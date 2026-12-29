<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import type { TableColumn } from './ListTable.svelte';
	import type { FormField } from './DrawerForm.svelte';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';

	let {
		columns,
		fields,
		onImport,
		disabled = false,
	}: {
		columns: TableColumn[];
		fields: FormField[];
		onImport: (rows: Record<string, unknown>[]) => Promise<void>;
		disabled?: boolean;
	} = $props();

	const tc = (key: string, params?: Record<string, string | number>) => t(key, params, { ns: 'common' });
	let fileInput: HTMLInputElement | undefined;
	let importing = $state(false);

	function parseCsv(text: string): string[][] {
		const rows: string[][] = [];
		let row: string[] = [];
		let cell = '';
		let inQuotes = false;
		const source = text.replace(/^\ufeff/, '');
		for (let i = 0; i < source.length; i += 1) {
			const ch = source[i];
			if (inQuotes) {
				if (ch === '"') {
					if (source[i + 1] === '"') {
						cell += '"';
						i += 1;
					} else {
						inQuotes = false;
					}
				} else {
					cell += ch;
				}
			} else if (ch === '"') {
				inQuotes = true;
			} else if (ch === ',') {
				row.push(cell);
				cell = '';
			} else if (ch === '\n') {
				row.push(cell);
				rows.push(row);
				row = [];
				cell = '';
			} else if (ch !== '\r') {
				cell += ch;
			}
		}
		if (cell.length > 0 || row.length > 0) {
			row.push(cell);
			rows.push(row);
		}
		return rows.filter((line) => line.some((value) => value.trim() !== ''));
	}

	function normalizeBool(value: string): boolean {
		return ['true', '1', 'on', 'yes', 'y'].includes(value.trim().toLowerCase());
	}

	async function handleFile(event: Event): Promise<void> {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file || importing) return;
		importing = true;
		try {
			const lines = parseCsv(await file.text());
			if (lines.length < 2) {
				toast.error(tc('actions.importEmpty'));
				return;
			}
			const headers = lines[0].map((header) => header.trim());
			const fieldByName = new Map(fields.map((field) => [field.name, field]));
			const columnByKey = new Map(columns.map((column) => [column.key, column]));
			const headerToField = headers.map((header) => {
				if (fieldByName.has(header)) return header;
				const byLabel = columns.find(
					(column) => column.label === header || columnByKey.get(column.key)?.label === header,
				);
				return byLabel?.key ?? '';
			});

			const records: Record<string, unknown>[] = [];
			for (const line of lines.slice(1)) {
				const values: Record<string, unknown> = {};
				headers.forEach((_header, index) => {
					const fieldName = headerToField[index];
					const field = fieldByName.get(fieldName);
					if (!field || !fieldName) return;
					const raw = (line[index] ?? '').trim();
					if (raw === '') return;
					if (field.type === 'number') values[fieldName] = Number(raw);
					else if (field.type === 'switch') values[fieldName] = normalizeBool(raw);
					else if (field.type === 'select') {
						const option = field.options?.find(
							(item) => item.label === raw || String(item.value) === raw,
						);
						values[fieldName] = option ? option.value : raw;
					} else values[fieldName] = raw;
				});
				if (Object.keys(values).length > 0) records.push(values);
			}
			if (records.length === 0) {
				toast.error(tc('actions.importEmpty'));
				return;
			}
			await onImport(records);
			toast.success(tc('actions.importSuccess', { count: records.length }));
		} catch (error) {
			console.error('[ImportButton] import failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			importing = false;
			if (fileInput) fileInput.value = '';
		}
	}
</script>

<input
	bind:this={fileInput}
	type="file"
	accept=".csv,text/csv"
	class="hidden"
	onchange={handleFile}
/>
<Button
	variant="outline"
	size="sm"
	onclick={() => fileInput?.click()}
	disabled={disabled || importing}
>
	<AppIcon name="download" size={14} class="rotate-180" />
	{importing ? tc('crud.loading') : tc('actions.import')}
</Button>

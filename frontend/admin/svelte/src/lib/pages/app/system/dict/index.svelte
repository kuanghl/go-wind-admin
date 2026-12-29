<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { makeUpdateMask, PaginationQuery } from '@go-wind/admin-core';
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import ListTable, { type TableColumn } from '#lib/components/crud/ListTable.svelte';
	import DrawerForm, { type FormField } from '#lib/components/crud/DrawerForm.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import { dictTypeCrud } from '#api/hooks/crud.js';
	import { apiClient } from '#api/client.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { getLocale, t } from '#lib/core/i18n.svelte.js';
	import { tf } from '#lib/core/field-label.js';

	type Row = Record<string, unknown>;
	interface I18nRow {
		languageCode: string;
		languageName: string;
		entryLabel: string;
		description: string;
	}
	const tc = (key: string) => t(key, undefined, { ns: 'common' });

	const columns = $derived<TableColumn[]>([
		{ key: 'typeCode', label: tf('typeCode') },
		{ key: 'typeName', label: tf('typeName') },
		{ key: 'sortOrder', label: tf('sortOrder'), align: 'right' },
		{ key: 'isEnabled', label: tf('isEnabled') },
		{ key: 'createdAt', label: tf('createdAt') },
	]);
	const fields = $derived<FormField[]>([
		{ name: 'typeName', label: tf('typeName'), required: true },
		{ name: 'typeCode', label: tf('typeCode'), required: true },
		{ name: 'sortOrder', label: tf('sortOrder'), type: 'number' },
		{ name: 'isEnabled', label: tf('isEnabled'), type: 'switch' },
	]);
	const searchFields = $derived<SearchField[]>([
		{ name: 'typeName', label: tf('typeName') },
		{ name: 'typeCode', label: tf('typeCode') },
	]);

	let entriesOpen = $state(false);
	let currentType = $state<Row | null>(null);
	let entries = $state<Row[]>([]);
	let entryTotal = $state(0);
	let entryPage = $state(1);
	let entryPageSize = $state(10);
	let entryLoading = $state(false);
	let entryError = $state<string | null>(null);

	let entryDrawerOpen = $state(false);
	let editingEntry = $state<Row | null>(null);
	let entrySaving = $state(false);

	let entryDeleteOpen = $state(false);
	let entryDeleteTarget = $state<Row | null>(null);
	let entryDeleting = $state(false);

	let i18nRows = $state<I18nRow[]>([]);
	let i18nLoading = $state(false);
	let languageCache = $state<Array<{ code: string; name: string }>>([]);

	const entryColumns = $derived<TableColumn[]>([
		{ key: 'entryLabel', label: t('pages.dict.entryLabel'), formatter: (row) => entryLabel(row) },
		{ key: 'entryValue', label: t('pages.dict.entryValue') },
		{ key: 'numericValue', label: tf('numericValue'), align: 'right' },
		{ key: 'sortOrder', label: tf('sortOrder'), align: 'right' },
		{ key: 'isEnabled', label: tf('isEnabled'), formatter: (row) => (row.isEnabled ? 'ON' : 'OFF') },
	]);

	const entryFields = $derived<FormField[]>([
		{ name: 'entryValue', label: t('pages.dict.entryValue'), type: 'text', required: true },
		{ name: 'numericValue', label: tf('numericValue'), type: 'number' },
		{ name: 'sortOrder', label: tf('sortOrder'), type: 'number' },
		{ name: 'isEnabled', label: tf('isEnabled'), type: 'switch' },
	]);

	const entryInitial = $derived(
		editingEntry
			? {
					entryValue: editingEntry.entryValue ?? '',
					numericValue: editingEntry.numericValue ?? '',
					sortOrder: editingEntry.sortOrder ?? 1,
					isEnabled: editingEntry.isEnabled ?? true,
				}
			: { entryValue: '', numericValue: '', sortOrder: 1, isEnabled: true },
	);

	function entryLabel(row: Row): string {
		const current = row.currentI18n as { entryLabel?: string } | undefined;
		if (current?.entryLabel) return current.entryLabel;
		const map = (row.i18n ?? {}) as Record<string, { entryLabel?: string }>;
		const preferred = map[getLocale()]?.entryLabel;
		if (preferred) return preferred;
		for (const item of Object.values(map)) {
			if (item?.entryLabel) return item.entryLabel;
		}
		return '-';
	}

	async function loadEntries(): Promise<void> {
		if (!currentType?.id) return;
		entryLoading = true;
		entryError = null;
		try {
			const query = new PaginationQuery({
				paging: { page: entryPage, pageSize: entryPageSize },
				formValues: { type_id: String(currentType.id) },
				orderBy: ['sort_order'],
			});
			const resp = await apiClient.dictEntryService.List(query.toRawParams() as never);
			entries = (resp.items ?? []) as Row[];
			entryTotal = Number(resp.total ?? 0);
		} catch (error) {
			console.error('[Dict] list entries failed:', error);
			entryError = getErrorMsg(error);
			toast.error(entryError);
		} finally {
			entryLoading = false;
		}
	}

	function openEntries(row: Row): void {
		currentType = row;
		entries = [];
		entryTotal = 0;
		entryPage = 1;
		entriesOpen = true;
		void loadEntries();
	}

	function closeEntries(): void {
		entriesOpen = false;
		entryDrawerOpen = false;
		editingEntry = null;
		currentType = null;
	}

	async function loadLanguages(): Promise<Array<{ code: string; name: string }>> {
		if (languageCache.length > 0) return languageCache;
		try {
			const query = new PaginationQuery({
				paging: { page: 1, pageSize: 200 },
				orderBy: ['sort_order'],
			});
			const resp = await apiClient.languageService.List(query.toRawParams() as never);
			languageCache = ((resp.items ?? []) as Array<Record<string, unknown>>)
				.filter((item) => item.languageCode)
				.map((item) => ({
					code: String(item.languageCode),
					name: String(item.nativeName || item.languageName || item.languageCode),
				}));
		} catch (error) {
			console.error('[Dict] load languages failed:', error);
			toast.error(getErrorMsg(error));
		}
		if (languageCache.length === 0) {
			languageCache = [
				{ code: 'zh-CN', name: 'zh-CN' },
				{ code: 'en-US', name: 'en-US' },
			];
		}
		return languageCache;
	}

	async function prepareEntryI18n(entry: Row | null): Promise<void> {
		i18nLoading = true;
		i18nRows = [];
		try {
			const languages = await loadLanguages();
			const map = (entry?.i18n ?? {}) as Record<
				string,
				{ entryLabel?: string; description?: string }
			>;
			i18nRows = languages.map((lang) => ({
				languageCode: lang.code,
				languageName: lang.name,
				entryLabel: map[lang.code]?.entryLabel ?? '',
				description: map[lang.code]?.description ?? '',
			}));
		} finally {
			i18nLoading = false;
		}
	}

	function openEntryCreate(): void {
		editingEntry = null;
		entryDrawerOpen = true;
		void prepareEntryI18n(null);
	}

	function openEntryEdit(row: Row): void {
		editingEntry = row;
		entryDrawerOpen = true;
		void prepareEntryI18n(row);
	}

	async function handleEntrySubmit(values: Record<string, unknown>): Promise<void> {
		if (!currentType?.id || entrySaving) return;
		entrySaving = true;
		try {
			const i18n: Record<string, unknown> = {};
			for (const row of i18nRows) {
				const label = row.entryLabel.trim();
				if (!label) continue;
				i18n[row.languageCode] = {
					languageCode: row.languageCode,
					entryLabel: label,
					description: row.description.trim(),
				};
			}
			if (Object.keys(i18n).length === 0) {
				throw new Error(`${t('pages.dict.entryLabel')}: ${tc('validation.required')}`);
			}
			const payload: Record<string, unknown> = {
				typeId: String(currentType.id),
				entryValue: String(values.entryValue ?? ''),
				numericValue:
					values.numericValue === '' || values.numericValue === undefined
						? undefined
						: Number(values.numericValue),
				sortOrder:
					values.sortOrder === '' || values.sortOrder === undefined
						? 1
						: Number(values.sortOrder),
				isEnabled: Boolean(values.isEnabled),
				i18n,
			};
			const data = Object.fromEntries(
				Object.entries(payload).filter(([, value]) => value !== undefined),
			);
			if (editingEntry?.id) {
				await apiClient.dictEntryService.Update({
					id: String(editingEntry.id),
					data: data as never,
					updateMask: makeUpdateMask(Object.keys(data)),
				} as never);
			} else {
				await apiClient.dictEntryService.Create({ data: data as never } as never);
			}
			toast.success(tc('actions.operationSuccess'));
			entryDrawerOpen = false;
			editingEntry = null;
			await loadEntries();
		} finally {
			entrySaving = false;
		}
	}

	async function confirmEntryDelete(): Promise<void> {
		if (!entryDeleteTarget?.id) return;
		entryDeleting = true;
		try {
			await apiClient.dictEntryService.Delete({ ids: [String(entryDeleteTarget.id)] });
			toast.success(tc('actions.deleteSuccess'));
			entryDeleteOpen = false;
			entryDeleteTarget = null;
			await loadEntries();
		} catch (error) {
			console.error('[Dict] delete entry failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			entryDeleting = false;
		}
	}
</script>

{#snippet entryAction(row: Row)}
	<Button
		variant="ghost"
		size="icon-sm"
		aria-label={t('pages.dict.dictEntry')}
		onclick={() => openEntries(row)}
	>
		<AppIcon name="list-todo" size={14} />
	</Button>
{/snippet}

	{#snippet entryExtra(_values: Record<string, unknown>)}
	<div class="border-t pt-4">
		<div class="mb-2 text-xs font-medium text-gowind-secondary">{t('pages.dict.i18nConfig')}</div>
		{#if i18nLoading}
			<div class="text-xs text-gowind-secondary">{tc('crud.loading')}</div>
		{:else}
			<div class="flex flex-col gap-3">
				{#each i18nRows as row, index (row.languageCode)}
					<div class="rounded-md border p-2.5">
						<div class="mb-2 text-xs font-medium text-gowind-regular">
							{row.languageName}
							<span class="ml-1 font-normal text-gowind-secondary">({row.languageCode})</span>
						</div>
						<div class="flex flex-col gap-2">
							<label class="flex flex-col gap-1">
								<span class="text-[11px] text-gowind-secondary">{t('pages.dict.entryLabel')}</span>
								<input
									class="h-8 rounded-md border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
									bind:value={i18nRows[index].entryLabel}
								/>
							</label>
							<label class="flex flex-col gap-1">
								<span class="text-[11px] text-gowind-secondary">{tf('description')}</span>
								<input
									class="h-8 rounded-md border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
									bind:value={i18nRows[index].description}
								/>
							</label>
						</div>
					</div>
				{/each}
			</div>
		{/if}
	</div>
{/snippet}

{#snippet entryRowActions(row: Row)}
		<div class="flex justify-end gap-1">
			<Button
				variant="ghost"
				size="icon-sm"
				aria-label={tc('actions.edit')}
				onclick={() => openEntryEdit(row)}
			>
				<AppIcon name="pencil" size={14} />
			</Button>
			<Button
				variant="ghost"
				size="icon-sm"
				class="text-destructive hover:text-destructive"
				aria-label={tc('actions.delete')}
				onclick={() => {
					entryDeleteTarget = row;
					entryDeleteOpen = true;
				}}
			>
				<AppIcon name="trash-2" size={14} />
			</Button>
		</div>
	{/snippet}

<EntityCrudPage
	title={t('routes.system.dict')}
	{columns}
	{fields}
	{searchFields}
	data={dictTypeCrud}
	extraActions={entryAction}
/>

{#if entriesOpen && currentType}
	<div class="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-3">
		<div
			role="dialog"
			aria-modal="true"
			aria-label={t('pages.dict.dictEntry')}
			class="flex max-h-[86vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border bg-card shadow-lg"
		>
			<div class="flex items-center justify-between border-b px-4 py-3">
				<div class="text-sm font-semibold text-gowind-primary">
					{t('pages.dict.dictEntry')} · {String(currentType.typeName ?? '')} ({String(
						currentType.typeCode ?? '',
					)})
				</div>
				<button
					type="button"
					class="rounded-md p-1 text-gowind-secondary hover:bg-muted"
					aria-label={tc('actions.close')}
					onclick={closeEntries}
				>
					<AppIcon name="x" size={16} />
				</button>
			</div>
			<div class="flex-1 overflow-y-auto p-4">
				<div class="mb-3 flex justify-end">
					<Button size="sm" onclick={openEntryCreate} disabled={entryLoading}>
						<AppIcon name="plus" size={14} />
						{tc('actions.create')}
					</Button>
				</div>
				<ListTable
					columns={entryColumns}
					rows={entries}
					loading={entryLoading}
					error={entryError}
					onRetry={() => void loadEntries()}
					total={entryTotal}
					page={entryPage}
					pageSize={entryPageSize}
					onPageChange={(next) => {
						entryPage = next;
						void loadEntries();
					}}
					onPageSizeChange={(next) => {
						entryPageSize = next;
						entryPage = 1;
						void loadEntries();
					}}
					actions={entryRowActions}
				/>
			</div>
			<div class="flex justify-end border-t px-4 py-3">
				<Button variant="outline" onclick={closeEntries}>{tc('actions.close')}</Button>
			</div>
		</div>
	</div>

	<DrawerForm
		bind:open={entryDrawerOpen}
		title={editingEntry
			? `${tc('actions.edit')} · ${t('pages.dict.dictEntry')}`
			: `${tc('actions.create')} · ${t('pages.dict.dictEntry')}`}
		fields={entryFields}
		initial={entryInitial}
		loading={entrySaving}
		onSubmit={handleEntrySubmit}
		extra={entryExtra}
	/>

	<ConfirmDialog
		bind:open={entryDeleteOpen}
		title={tc('actions.deleteConfirm')}
		description={entryLabel(entryDeleteTarget ?? {})}
		confirmText={tc('actions.delete')}
		loading={entryDeleting}
		onConfirm={confirmEntryDelete}
	/>
{/if}

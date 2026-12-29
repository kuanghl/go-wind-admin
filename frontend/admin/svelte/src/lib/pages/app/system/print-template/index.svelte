<script lang="ts">
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { PaginationQuery } from '@go-wind/admin-core';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import ListTable, { type TableColumn } from '#lib/components/crud/ListTable.svelte';
	import SearchForm from '#lib/components/crud/SearchForm.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import DesignerModal, {
		type PrintTemplateMode,
	} from './designer-modal.svelte';
	import { apiClient } from '#api/client.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';

	type Row = Record<string, unknown>;

	const tc = (key: string) => t(key, undefined, { ns: 'common' });
	const tk = (key: string) => t(`pages.printTemplate.${key}`);

	let searchValues = $state<Record<string, string>>({ name: '', code: '' });
	let rows = $state<Row[]>([]);
	let total = $state(0);
	let page = $state(1);
	let pageSize = $state(10);
	let loading = $state(false);
	let loadError = $state<string | null>(null);

	let designerOpen = $state(false);
	let designerMode = $state<PrintTemplateMode>('create');
	let designerTemplate = $state<Row | null>(null);

	let deleteOpen = $state(false);
	let deleteTarget = $state<Row | null>(null);
	let deleting = $state(false);

	let aiOpen = $state(false);
	let aiDescription = $state('');
	let aiPaperSize = $state('A4');
	let aiOrientation = $state('portrait');
	let aiResourceKey = $state('');
	let aiGenerating = $state(false);

	const columns = $derived<TableColumn[]>([
		{ key: 'name', label: tk('name') },
		{ key: 'code', label: tk('code') },
		{ key: 'resourceKey', label: tk('resourceKey'), formatter: (row) => String(row.resourceKey || '-') },
		{ key: 'paperSize', label: tk('paperSize') },
		{
			key: 'orientation',
			label: tk('orientation'),
			formatter: (row) => (row.orientation === 'landscape' ? tk('landscape') : tk('portrait')),
		},
		{
			key: 'isEnabled',
			label: tk('isEnabled'),
			formatter: (row) => (row.isEnabled ? tk('enabledTag') : tk('disabledTag')),
		},
		{
			key: 'isBuiltIn',
			label: tk('isBuiltIn'),
			formatter: (row) => (row.isBuiltIn ? tk('builtInTag') : tk('customTag')),
		},
		{
			key: 'createdAt',
			label: tf('createdAt'),
			formatter: (row) => {
				if (!row.createdAt) return '-';
				const d = new Date(String(row.createdAt));
				return Number.isNaN(d.getTime()) ? String(row.createdAt) : d.toLocaleString();
			},
		},
	]);

	function tf(key: string): string {
		return t(key, undefined, { ns: 'fields' });
	}

	async function load(): Promise<void> {
		loading = true;
		loadError = null;
		try {
			const formValues: Record<string, string> = {};
			if (searchValues.name) formValues.name = searchValues.name;
			if (searchValues.code) formValues.code = searchValues.code;
			const query = new PaginationQuery({ paging: { page, pageSize }, formValues });
			const resp = await apiClient.printTemplateService.List(query.toRawParams() as never);
			rows = (resp.items ?? []) as Row[];
			total = Number(resp.total ?? 0);
		} catch (error) {
			console.error('[PrintTemplate] list failed:', error);
			loadError = getErrorMsg(error);
			toast.error(loadError);
		} finally {
			loading = false;
		}
	}

	function openDesigner(mode: PrintTemplateMode, row: Row | null = null): void {
		designerMode = mode;
		designerTemplate = row;
		designerOpen = true;
	}

	async function confirmDelete(): Promise<void> {
		if (!deleteTarget?.id || deleting) return;
		deleting = true;
		try {
			await apiClient.printTemplateService.Delete({ id: String(deleteTarget.id) });
			toast.success(tk('deleteSuccess'));
			deleteOpen = false;
			deleteTarget = null;
			await load();
		} catch (error) {
			console.error('[PrintTemplate] delete failed:', error);
			toast.error(getErrorMsg(error) || tk('deleteFailed'));
		} finally {
			deleting = false;
		}
	}

	function openAiModal(): void {
		aiDescription = '';
		aiPaperSize = 'A4';
		aiOrientation = 'portrait';
		aiResourceKey = '';
		aiOpen = true;
	}

	function nameFromDescription(description: string): string {
		const firstLine = description.split('\n')[0]?.trim() ?? '';
		return firstLine.length > 30 ? `${firstLine.slice(0, 30)}…` : firstLine;
	}

	async function handleAiGenerate(): Promise<void> {
		if (aiGenerating) return;
		const description = aiDescription.trim();
		if (!description) {
			toast.warning(tk('aiDescriptionRequired'));
			return;
		}
		aiGenerating = true;
		try {
			const resp = await apiClient.printTemplateService.GenerateTemplate({
				description,
				paperSize: aiPaperSize || undefined,
				orientation: aiOrientation || undefined,
				resourceKey: aiResourceKey.trim() || undefined,
			});
			toast.success(tk('aiGenerateSuccess'));
			aiOpen = false;
			openDesigner('ai', {
				name: nameFromDescription(description),
				payload: resp.payload,
				paperSize: aiPaperSize,
				orientation: aiOrientation,
				resourceKey: aiResourceKey.trim() || undefined,
			});
		} catch (error) {
			console.error('[PrintTemplate] AI generate failed:', error);
			toast.error(getErrorMsg(error) || tk('aiGenerateFailed'));
		} finally {
			aiGenerating = false;
		}
	}

	onMount(() => {
		void load();
	});
</script>

{#snippet rowActions(row: Row)}
	<div class="flex justify-end gap-0.5">
		<Button variant="ghost" size="icon-sm" aria-label={tc('actions.edit')} onclick={() => openDesigner('edit', row)}>
			<AppIcon name="pencil" size={14} />
		</Button>
		<Button variant="ghost" size="icon-sm" aria-label={tc('actions.copy')} onclick={() => openDesigner('copy', row)}>
			<AppIcon name="layout-template" size={14} />
		</Button>
		{#if !row.isBuiltIn}
			<Button
				variant="ghost"
				size="icon-sm"
				class="text-destructive hover:text-destructive"
				aria-label={tc('actions.delete')}
				onclick={() => {
					deleteTarget = row;
					deleteOpen = true;
				}}
			>
				<AppIcon name="trash-2" size={14} />
			</Button>
		{/if}
	</div>
{/snippet}

<div class="flex flex-col gap-4">
	<div class="rounded-xl border bg-card p-5 shadow-card">
		<SearchForm
			fields={[
				{ name: 'name', label: tk('name') },
				{ name: 'code', label: tk('code') },
			]}
			bind:values={searchValues}
			{loading}
			onSearch={() => {
				page = 1;
				void load();
			}}
			onReset={() => {
				searchValues = { name: '', code: '' };
				page = 1;
				void load();
			}}
		/>
	</div>

	<div class="flex flex-wrap items-center justify-between gap-2">
		<h1 class="text-lg font-semibold tracking-tight text-gowind-primary">{t('routes.system.printTemplates')}</h1>
		<div class="flex items-center gap-2">
			<Button variant="outline" onclick={openAiModal} disabled={loading}>
				<AppIcon name="sparkles" size={15} />
				{tk('aiGenerate')}
			</Button>
			<Button onclick={() => openDesigner('create')} disabled={loading}>
				<AppIcon name="plus" size={15} />
				{tc('actions.create')}
			</Button>
		</div>
	</div>

	<ListTable
		{columns}
		{rows}
		{loading}
		error={loadError}
		{total}
		{page}
		{pageSize}
		onRetry={load}
		onPageChange={(next) => {
			page = next;
			void load();
		}}
		onPageSizeChange={(next) => {
			pageSize = next;
			page = 1;
			void load();
		}}
		actions={rowActions}
	/>

	<DesignerModal
		bind:open={designerOpen}
		mode={designerMode}
		template={designerTemplate}
		onSaved={load}
	/>

	<ConfirmDialog
		bind:open={deleteOpen}
		title={tc('actions.deleteConfirm')}
		description={String(deleteTarget?.name ?? '')}
		confirmText={tc('actions.delete')}
		loading={deleting}
		onConfirm={confirmDelete}
	/>

	{#if aiOpen}
		<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3">
			<div
				role="dialog"
				aria-modal="true"
				aria-label={tk('aiGenerateTitle')}
				class="w-full max-w-[560px] rounded-xl border bg-card p-5 shadow-lg"
			>
				<div class="mb-4 text-base font-semibold text-gowind-primary">{tk('aiGenerateTitle')}</div>
				<div class="flex flex-col gap-3">
					<label class="flex flex-col gap-1.5 text-sm">
						<span class="text-xs text-gowind-secondary">{tk('aiDescription')}</span>
						<textarea
							class="min-h-24 rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
							maxlength="2000"
							placeholder={tk('aiDescriptionPlaceholder')}
							bind:value={aiDescription}
							disabled={aiGenerating}
						></textarea>
					</label>
					<div class="grid gap-3 sm:grid-cols-2">
						<label class="flex flex-col gap-1.5 text-sm">
							<span class="text-xs text-gowind-secondary">{tk('paperSize')}</span>
							<select
								class="h-8 rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
								bind:value={aiPaperSize}
								disabled={aiGenerating}
							>
								{#each ['A4', 'A5', 'A3', 'B5'] as size (size)}
									<option value={size}>{size}</option>
								{/each}
							</select>
						</label>
						<label class="flex flex-col gap-1.5 text-sm">
							<span class="text-xs text-gowind-secondary">{tk('orientation')}</span>
							<select
								class="h-8 rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
								bind:value={aiOrientation}
								disabled={aiGenerating}
							>
								<option value="portrait">{tk('portrait')}</option>
								<option value="landscape">{tk('landscape')}</option>
							</select>
						</label>
					</div>
					<label class="flex flex-col gap-1.5 text-sm">
						<span class="text-xs text-gowind-secondary">{tk('aiResourceKey')}</span>
						<input
							class="h-8 rounded-md border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
							maxlength="100"
							bind:value={aiResourceKey}
							disabled={aiGenerating}
						/>
					</label>
				</div>
				<div class="mt-5 flex justify-end gap-2">
					<Button variant="outline" onclick={() => (aiOpen = false)} disabled={aiGenerating}>
						{tc('actions.cancel')}
					</Button>
					<Button onclick={handleAiGenerate} disabled={aiGenerating}>
						{tk('aiGenerateButton')}
					</Button>
				</div>
			</div>
		</div>
	{/if}
</div>

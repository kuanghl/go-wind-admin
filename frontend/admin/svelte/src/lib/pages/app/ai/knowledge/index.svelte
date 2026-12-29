<script lang="ts">
	import { toast } from 'svelte-sonner';
	import EntityCrudPage from '#lib/components/crud/EntityCrudPage.svelte';
	import ListTable, { type TableColumn } from '#lib/components/crud/ListTable.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import type { FormField } from '#lib/components/crud/DrawerForm.svelte';
	import type { SearchField } from '#lib/components/crud/SearchForm.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import { aiKnowledgeBaseCrud } from '#api/hooks/crud.js';
	import { apiClient } from '#api/client.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { tf } from '#lib/core/field-label.js';
	import { t } from '#lib/core/i18n.svelte.js';

	type Row = Record<string, unknown>;
	const tc = (key: string) => t(key, undefined, { ns: 'common' });
	const tk = (key: string) => t(`pages.ai_knowledge.${key}`);

	const columns = $derived<TableColumn[]>([
		{ key: 'name', label: tf('name') },
		{ key: 'description', label: tf('description') },
		{ key: 'embeddingModel', label: tf('embeddingModel') },
		{ key: 'docCount', label: tf('docCount'), align: 'right' },
		{ key: 'updatedAt', label: tf('updatedAt') },
	]);
	const fields = $derived<FormField[]>([
		{ name: 'name', label: tf('name'), required: true },
		{ name: 'description', label: tf('description'), type: 'textarea' },
		{ name: 'embeddingModel', label: tf('embeddingModel') },
		{ name: 'providerId', label: tf('providerId') },
	]);
	const searchFields = $derived<SearchField[]>([{ name: 'name', label: tf('name') }]);

	let refreshKey = $state(0);

	let docsOpen = $state(false);
	let docsBase = $state<Row | null>(null);
	let docs = $state<Row[]>([]);
	let docsLoading = $state(false);
	let docsError = $state<string | null>(null);
	let docName = $state('');
	let docContent = $state('');
	let uploading = $state(false);
	let uploadingFile = $state(false);
	let fileInput = $state<HTMLInputElement | null>(null);

	let docDeleteOpen = $state(false);
	let docDeleteTarget = $state<Row | null>(null);
	let docDeleting = $state(false);

	const docColumns = $derived<TableColumn[]>([
		{ key: 'name', label: tk('docName') },
		{ key: 'status', label: tk('docStatus'), formatter: (row) => String(row.status || 'FAILED') },
		{ key: 'chunkCount', label: tk('docChunks'), align: 'right' },
	]);

	async function loadDocs(baseId: string): Promise<void> {
		docsLoading = true;
		docsError = null;
		try {
			const resp = await apiClient.aiKnowledgeBaseService.ListDocs({ baseId });
			docs = (resp.items ?? []) as Row[];
		} catch (error) {
			console.error('[AiKnowledge] list docs failed:', error);
			docsError = getErrorMsg(error) || tk('fetchFailed');
			toast.error(docsError);
		} finally {
			docsLoading = false;
		}
	}

	function openDocs(row: Row): void {
		docsBase = row;
		docs = [];
		docName = '';
		docContent = '';
		docsOpen = true;
		if (row.id) void loadDocs(String(row.id));
	}

	function closeDocs(): void {
		docsOpen = false;
		docsBase = null;
	}

	async function handleUpload(): Promise<void> {
		if (!docsBase?.id || uploading) return;
		if (!docName.trim() || !docContent.trim()) return;
		uploading = true;
		const baseId = String(docsBase.id);
		try {
			const resp = await apiClient.aiKnowledgeBaseService.UploadDoc({
				baseId,
				name: docName.trim(),
				content: docContent,
			});
			toast.success(tk('uploadSuccess').replace('{chunks}', String(resp.chunkCount ?? 0)));
			docName = '';
			docContent = '';
			await loadDocs(baseId);
			refreshKey += 1;
		} catch (error) {
			console.error('[AiKnowledge] upload doc failed:', error);
			toast.error(getErrorMsg(error) || tk('uploadFailed'));
		} finally {
			uploading = false;
		}
	}

	function fileToBase64(file: File): Promise<string> {
		return new Promise((resolve, reject) => {
			const reader = new FileReader();
			reader.onerror = () => reject(reader.error ?? new Error('文件读取失败'));
			reader.onload = () => {
				const dataUrl = String(reader.result ?? '');
				const idx = dataUrl.indexOf('base64,');
				resolve(idx >= 0 ? dataUrl.slice(idx + 'base64,'.length) : '');
			};
			reader.readAsDataURL(file);
		});
	}

	async function handleFileChange(event: Event): Promise<void> {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file || !docsBase?.id || uploadingFile) return;
		uploadingFile = true;
		const baseId = String(docsBase.id);
		try {
			const contentBase64 = await fileToBase64(file);
			const resp = await apiClient.aiKnowledgeBaseService.UploadDocFile({
				baseId,
				fileName: file.name,
				contentBase64,
			});
			toast.success(tk('uploadSuccess').replace('{chunks}', String(resp.chunkCount ?? 0)));
			await loadDocs(baseId);
			refreshKey += 1;
		} catch (error) {
			console.error('[AiKnowledge] upload doc file failed:', error);
			toast.error(getErrorMsg(error) || tk('uploadFailed'));
		} finally {
			uploadingFile = false;
		}
	}

	async function confirmDeleteDoc(): Promise<void> {
		if (!docsBase?.id || !docDeleteTarget?.id) return;
		docDeleting = true;
		const baseId = String(docsBase.id);
		try {
			await apiClient.aiKnowledgeBaseService.DeleteDoc({
				baseId,
				id: String(docDeleteTarget.id),
			});
			toast.success(tk('deleteSuccess'));
			docDeleteOpen = false;
			docDeleteTarget = null;
			await loadDocs(baseId);
			refreshKey += 1;
		} catch (error) {
			console.error('[AiKnowledge] delete doc failed:', error);
			toast.error(getErrorMsg(error) || tk('fetchFailed'));
		} finally {
			docDeleting = false;
		}
	}
</script>

{#snippet docsAction(row: Row)}
	<Button variant="ghost" size="icon-sm" aria-label={tk('docs')} onclick={() => openDocs(row)}>
		<AppIcon name="book-open" size={14} />
	</Button>
{/snippet}

{#snippet docRowActions(row: Row)}
	<Button
		variant="ghost"
		size="icon-sm"
		class="text-destructive hover:text-destructive"
		aria-label={tc('actions.delete')}
		onclick={() => {
			docDeleteTarget = row;
			docDeleteOpen = true;
		}}
	>
		<AppIcon name="trash-2" size={14} />
	</Button>
{/snippet}

{#key refreshKey}
	<EntityCrudPage
		title={t('routes.ai.knowledge')}
		{columns}
		{fields}
		{searchFields}
		data={aiKnowledgeBaseCrud}
		extraActions={docsAction}
	/>
{/key}

{#if docsOpen && docsBase}
	<div class="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-3">
		<div
			role="dialog"
			aria-modal="true"
			aria-label={tk('docs')}
			class="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border bg-card shadow-lg"
		>
			<div class="flex items-center justify-between border-b px-4 py-3">
				<div class="text-sm font-semibold text-gowind-primary">
					{tk('docsTitle').replace('{name}', String(docsBase.name ?? ''))}
				</div>
				<button
					type="button"
					class="rounded-md p-1 text-gowind-secondary hover:bg-muted"
					aria-label={tc('actions.close')}
					onclick={closeDocs}
				>
					<AppIcon name="x" size={16} />
				</button>
			</div>
			<div class="flex-1 overflow-y-auto p-4">
				<div class="mb-4 flex flex-col gap-2">
					<input
						class="h-8 rounded-md border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
						placeholder={tk('docNamePlaceholder')}
						maxlength="100"
						bind:value={docName}
						disabled={uploading}
					/>
					<textarea
						class="min-h-28 rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
						placeholder={tk('docContentPlaceholder')}
						maxlength="50000"
						bind:value={docContent}
						disabled={uploading}
					></textarea>
					<div class="flex flex-wrap items-center gap-2">
						<Button
							size="sm"
							onclick={handleUpload}
							disabled={uploading || uploadingFile || !docName.trim() || !docContent.trim()}
						>
							<AppIcon name="upload" size={14} />
							{tk('upload')}
						</Button>
						<input
							bind:this={fileInput}
							type="file"
							class="hidden"
							accept=".txt,.md,.markdown,.csv,.log,.json,.xml,.yml,.yaml,.html,.htm,.docx,.pdf"
							onchange={handleFileChange}
						/>
						<Button
							variant="outline"
							size="sm"
							onclick={() => fileInput?.click()}
							disabled={uploading || uploadingFile}
						>
							<AppIcon name="file-code-2" size={14} />
							{tk('uploadFile')}
						</Button>
						<span class="text-xs text-gowind-secondary">{tk('supportedFormats')}</span>
					</div>
				</div>
				<ListTable
					columns={docColumns}
					rows={docs}
					loading={docsLoading}
					error={docsError}
					onRetry={() => { if (docsBase?.id) void loadDocs(String(docsBase.id)); }}
					total={docs.length}
					page={1}
					pageSize={Math.max(10, docs.length)}
					actions={docRowActions}
				/>
			</div>
			<div class="flex justify-end border-t px-4 py-3">
				<Button variant="outline" onclick={closeDocs}>{tc('actions.close')}</Button>
			</div>
		</div>
	</div>

	<ConfirmDialog
		bind:open={docDeleteOpen}
		title={tc('actions.deleteConfirm')}
		description={tk('deleteDocConfirm')}
		confirmText={tc('actions.delete')}
		loading={docDeleting}
		onConfirm={confirmDeleteDoc}
	/>
{/if}

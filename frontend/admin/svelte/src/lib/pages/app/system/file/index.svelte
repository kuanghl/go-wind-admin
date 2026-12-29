<script lang="ts">
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { PaginationQuery } from '@go-wind/admin-core';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import ListTable, { type TableColumn } from '#lib/components/crud/ListTable.svelte';
	import SearchForm from '#lib/components/crud/SearchForm.svelte';
	import ConfirmDialog from '#lib/components/ConfirmDialog.svelte';
	import { apiClient } from '#api/client.js';
	import { uploadFile, downloadFile } from '#api/hooks/file.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { tf } from '#lib/core/field-label.js';

	type Row = Record<string, unknown>;

	const tc = (key: string) => t(key, undefined, { ns: 'common' });

	let searchValues = $state<Record<string, string>>({ fileName: '' });
	let rows = $state<Row[]>([]);
	let total = $state(0);
	let page = $state(1);
	let pageSize = $state(10);
	let loading = $state(false);
	let loadError = $state<string | null>(null);
	let uploading = $state(false);
	let downloadingId = $state<string | null>(null);
	let fileInput = $state<HTMLInputElement | null>(null);

	let deleteOpen = $state(false);
	let deleteTarget = $state<Row | null>(null);
	let deleting = $state(false);

	const columns = $derived<TableColumn[]>([
		{ key: 'fileName', label: tf('fileName') },
		{ key: 'saveFileName', label: t('pages.file.saveFileName') },
		{ key: 'sizeFormat', label: tf('sizeFormat'), align: 'right' },
		{ key: 'bucketName', label: tf('bucketName') },
		{ key: 'fileDirectory', label: tf('fileDirectory') },
		{ key: 'createdAt', label: tf('createdAt') },
	]);

	async function load(): Promise<void> {
		loading = true;
		loadError = null;
		try {
			const formValues = searchValues.fileName ? { fileName: searchValues.fileName } : {};
			const query = new PaginationQuery({ paging: { page, pageSize }, formValues });
			const resp = await apiClient.fileService.List(query.toRawParams() as never);
			rows = (resp.items ?? []) as Row[];
			total = Number(resp.total ?? 0);
		} catch (error) {
			console.error('[File] list failed:', error);
			loadError = getErrorMsg(error);
			toast.error(loadError);
		} finally {
			loading = false;
		}
	}

	function chooseFile(): void {
		fileInput?.click();
	}

	async function handleFileChange(event: Event): Promise<void> {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file || uploading) return;
		uploading = true;
		try {
			await uploadFile('images', 'temp', file);
			toast.success(t('pages.file.notification.upload_success'));
			await load();
		} catch (error) {
			console.error('[File] upload failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			uploading = false;
		}
	}

	async function handleDownload(row: Row): Promise<void> {
		const id = String(row.id ?? '');
		if (downloadingId) return;
		const bucketName = String(row.bucketName ?? '');
		const objectName =
			row.fileDirectory && row.saveFileName
				? `${String(row.fileDirectory)}/${String(row.saveFileName)}`
				: '';
		if (!bucketName || !objectName) {
			toast.error(t('pages.file.missingObject'));
			return;
		}
		downloadingId = id;
		try {
			await downloadFile(bucketName, objectName, true);
		} catch (error) {
			console.error('[File] download failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			downloadingId = null;
		}
	}

	async function confirmDelete(): Promise<void> {
		if (!deleteTarget?.id) return;
		deleting = true;
		try {
			await apiClient.fileService.Delete({ id: String(deleteTarget.id) });
			toast.success(tc('actions.deleteSuccess'));
			deleteOpen = false;
			deleteTarget = null;
			await load();
		} catch (error) {
			console.error('[File] delete failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			deleting = false;
		}
	}

	onMount(() => {
		void load();
	});
</script>

<div class="flex flex-col gap-4">
	<div class="rounded-xl border bg-card p-5 shadow-card">
		<SearchForm
			fields={[{ name: 'fileName', label: tf('fileName') }]}
			bind:values={searchValues}
			{loading}
			onSearch={() => {
				page = 1;
				void load();
			}}
			onReset={() => {
				searchValues = { fileName: '' };
				page = 1;
				void load();
			}}
		/>
	</div>

	<div class="flex flex-wrap items-center justify-between gap-2">
		<h1 class="text-lg font-semibold tracking-tight text-gowind-primary">{t('routes.system.file')}</h1>
		<div class="flex items-center gap-2">
			<input
				bind:this={fileInput}
				type="file"
				class="hidden"
				onchange={handleFileChange}
			/>
			<Button onclick={chooseFile} disabled={uploading || loading}>
				<AppIcon name="upload" size={15} />
				{t('pages.file.button.upload')}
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

	{#snippet rowActions(row: Row)}
		<div class="flex justify-end gap-1">
			<Button
				variant="ghost"
				size="icon-sm"
				aria-label={tf('fileName')}
				disabled={downloadingId !== null}
				onclick={() => handleDownload(row)}
			>
				<AppIcon name="download" size={14} />
			</Button>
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
		</div>
	{/snippet}

	<ConfirmDialog
		bind:open={deleteOpen}
		title={tc('actions.deleteConfirm')}
		description={String(deleteTarget?.fileName ?? '')}
		confirmText={tc('actions.delete')}
		loading={deleting}
		onConfirm={confirmDelete}
	/>
</div>

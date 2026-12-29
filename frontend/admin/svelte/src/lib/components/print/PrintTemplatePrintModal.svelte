<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import { t } from '#lib/core/i18n.svelte.js';
	import {
		printDialog,
		closePrintDialog,
		selectPrintTemplate,
		downloadServerPdf,
	} from '#lib/stores/print-dialog.svelte.js';

	let frame = $state<HTMLIFrameElement | null>(null);
	const tk = (key: string) => t(`pages.printTemplate.${key}`);
	const tc = (key: string) => t(key, undefined, { ns: 'common' });

	const batchCount = $derived(Array.isArray(printDialog.data) ? printDialog.data.length : 1);

	function handlePrint(): void {
		frame?.contentWindow?.print();
	}
</script>

{#if printDialog.open}
	<div class="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-3">
		<div
			role="dialog"
			aria-modal="true"
			aria-label={tk('printTitle')}
			class="flex max-h-[90vh] w-[78vw] max-w-[1200px] min-w-[min(92vw,640px)] flex-col overflow-hidden rounded-xl border bg-card shadow-lg"
		>
			<div class="flex items-center justify-between border-b px-4 py-3">
				<div class="text-sm font-semibold text-gowind-primary">
					{tk('printTitle')}{#if batchCount > 1}
						· {tk('batchCount').replace('{{count}}', String(batchCount)).replace('{count}', String(batchCount))}{/if}
				</div>
				<button
					type="button"
					class="rounded-md p-1 text-gowind-secondary hover:bg-muted"
					aria-label={tc('actions.close')}
					onclick={closePrintDialog}
				>
					<AppIcon name="x" size={16} />
				</button>
			</div>
			<div class="min-h-[320px] flex-1 overflow-auto bg-muted/40 p-3">
				{#if printDialog.loading}
					<div class="py-16 text-center text-sm text-gowind-secondary">{tk('rendering')}</div>
				{:else if printDialog.templates.length === 0}
					<div class="py-16 text-center">
						<div class="text-sm text-gowind-regular">{tk('noTemplate')}</div>
						<div class="mt-1 text-xs text-gowind-secondary">{tk('noTemplateHint')}</div>
					</div>
				{:else}
					<div class="relative h-[64vh]">
						{#if printDialog.rendering}
							<div class="absolute inset-0 z-10 flex items-center justify-center bg-card/60 text-sm text-gowind-secondary">
								{tk('rendering')}
							</div>
						{/if}
						<iframe
							bind:this={frame}
							title="print-preview"
							srcdoc={printDialog.html}
							class="h-full w-full rounded-md border bg-white"
						></iframe>
					</div>
				{/if}
			</div>
			<div class="flex flex-wrap items-center justify-end gap-2 border-t px-4 py-3">
				{#if printDialog.templates.length > 0}
					<select
						class="h-8 min-w-[220px] rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
						value={printDialog.selectedId}
						onchange={(event) => selectPrintTemplate((event.currentTarget as HTMLSelectElement).value)}
					>
						{#each printDialog.templates as item (item.id)}
							<option value={item.id}>{item.name || item.code || String(item.id)}</option>
						{/each}
					</select>
				{/if}
				<Button
					variant="outline"
					onclick={downloadServerPdf}
					disabled={printDialog.templates.length === 0 || printDialog.rendering || printDialog.serverPdfLoading}
				>
					{tk('serverPdf')}
				</Button>
				<Button
					onclick={handlePrint}
					disabled={printDialog.templates.length === 0 || printDialog.rendering}
				>
					<AppIcon name="printer" size={14} />
					{tk('print')}
				</Button>
			</div>
		</div>
	</div>
{/if}

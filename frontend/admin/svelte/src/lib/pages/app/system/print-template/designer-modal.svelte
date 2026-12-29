<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { makeUpdateMask } from '@go-wind/admin-core';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import VueIsland from '#lib/components/island/VueIsland.svelte';
	import { loadPrintDesigner } from '#lib/components/island/designer-loaders.js';
	import { apiClient } from '#api/client.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';

	export type PrintTemplateMode = 'create' | 'edit' | 'copy' | 'ai';
	type Row = Record<string, unknown>;

	let {
		open = $bindable(false),
		mode = 'create',
		template = null,
		onSaved,
	}: {
		open?: boolean;
		mode?: PrintTemplateMode;
		template?: Row | null;
		onSaved?: () => void;
	} = $props();

	const tc = (key: string) => t(key, undefined, { ns: 'common' });
	const tk = (key: string) => t(`pages.printTemplate.${key}`);

	let name = $state('');
	let code = $state('');
	let resourceKey = $state('');
	let paperSize = $state('A4');
	let orientation = $state('portrait');
	let isEnabled = $state(true);
	let sortOrder = $state(100);
	let sampleData = $state('');

	let initialTemplate = $state<unknown>(null);
	let canvasKey = $state(0);
	let islandApi = $state<{ getInstance: () => unknown } | null>(null);
	let saving = $state(false);
	let wasOpen = false;
	let initSeq = 0;

	let previewOpen = $state(false);
	let previewLoading = $state(false);
	let previewHtml = $state('');
	let previewError = $state('');
	let previewFrame = $state<HTMLIFrameElement | null>(null);

	const title = $derived(
		mode === 'create'
			? tk('createTitle')
			: mode === 'copy'
				? tk('copyTitle')
				: mode === 'ai'
					? tk('aiGenerateTitle')
					: tk('editTitle'),
	);

	const templateFields = $derived(fieldsFromSample(parseSample(sampleData)));

	$effect(() => {
		if (open && !wasOpen) void initForm();
		if (!open && wasOpen) islandApi = null;
		wasOpen = open;
	});

	function parseSample(text: string): Record<string, unknown> {
		if (!text.trim()) return {};
		try {
			const value = JSON.parse(text);
			return value && typeof value === 'object' && !Array.isArray(value)
				? (value as Record<string, unknown>)
				: {};
		} catch (error) {
			console.warn('[PrintTemplateDesigner] invalid sample JSON, fallback to empty:', error);
			return {};
		}
	}

	function fieldsFromSample(data: Record<string, unknown>): Array<Record<string, unknown>> {
		const out: Array<Record<string, unknown>> = [];
		let order = 0;
		const push = (key: string, label: string, fieldType: string) => {
			out.push({ fieldKey: key, fieldLabel: label, fieldType, sortOrder: ++order });
		};
		const walk = (obj: Record<string, unknown>, prefix: string) => {
			Object.entries(obj || {}).forEach(([key, value]) => {
				const fullKey = prefix ? `${prefix}.${key}` : key;
				if (Array.isArray(value)) {
					push(fullKey, key, 'list');
					value.forEach((item) => {
						if (item && typeof item === 'object' && !Array.isArray(item)) {
							walk(item as Record<string, unknown>, `${fullKey}[]`);
						}
					});
				} else if (value && typeof value === 'object') {
					walk(value as Record<string, unknown>, fullKey);
				} else {
					push(fullKey, key, typeof value === 'number' ? 'number' : 'text');
				}
			});
		};
		walk(data, '');
		return out;
	}

	function extractRedundant(payload: string): { paperSize?: string; orientation?: string } {
		try {
			const tpl = JSON.parse(payload || '{}') as Record<string, unknown>;
			return {
				paperSize: typeof tpl.paperSize === 'string' ? tpl.paperSize : undefined,
				orientation: typeof tpl.orientation === 'string' ? tpl.orientation : undefined,
			};
		} catch (error) {
			console.warn('[PrintTemplateDesigner] parse redundant fields failed:', error);
			return {};
		}
	}

	async function defaultTemplate(): Promise<unknown> {
		const mod = await import('@go-wind/print-canvas');
		return mod.createDefaultTemplate();
	}

	function parsePayload(payload: unknown): unknown | null {
		if (!payload) return null;
		if (typeof payload === 'string') {
			try {
				return JSON.parse(payload);
			} catch (error) {
				console.error('[PrintTemplateDesigner] invalid payload:', error);
				return null;
			}
		}
		if (typeof payload === 'object') return payload;
		return null;
	}

	async function initForm(): Promise<void> {
		const seq = ++initSeq;
		const row = template;
		previewOpen = false;
		previewHtml = '';
		previewError = '';
		islandApi = null;
		if (mode === 'create') {
			name = '';
			code = '';
			resourceKey = '';
			paperSize = 'A4';
			orientation = 'portrait';
			isEnabled = true;
			sortOrder = 100;
			sampleData = '';
		} else if (mode === 'ai') {
			name = String(row?.name ?? '');
			code = '';
			resourceKey = String(row?.resourceKey ?? '');
			paperSize = String(row?.paperSize || 'A4');
			orientation = String(row?.orientation || 'portrait');
			isEnabled = true;
			sortOrder = 100;
			sampleData = '';
		} else if (mode === 'copy') {
			name = `${String(row?.name ?? '')} ${tk('copySuffix')}`;
			code = '';
			resourceKey = String(row?.resourceKey ?? '');
			paperSize = String(row?.paperSize || 'A4');
			orientation = String(row?.orientation || 'portrait');
			isEnabled = row?.isEnabled !== false;
			sortOrder = Number(row?.sortOrder ?? 100);
			sampleData = '';
		} else {
			name = String(row?.name ?? '');
			code = String(row?.code ?? '');
			resourceKey = String(row?.resourceKey ?? '');
			paperSize = String(row?.paperSize || 'A4');
			orientation = String(row?.orientation || 'portrait');
			isEnabled = row?.isEnabled !== false;
			sortOrder = Number(row?.sortOrder ?? 100);
			sampleData = '';
		}
		let tpl = mode === 'create' ? null : parsePayload(row?.payload);
		if (!tpl) {
			try {
				tpl = await defaultTemplate();
			} catch (error) {
				console.error('[PrintTemplateDesigner] createDefaultTemplate failed:', error);
				toast.error(getErrorMsg(error));
				tpl = {};
			}
		}
		if (seq !== initSeq) return;
		initialTemplate = tpl;
		canvasKey += 1;
	}

	function currentTemplateJson(): string | null {
		const instance = islandApi?.getInstance() as
			| { getTemplateJson?: () => unknown }
			| undefined;
		try {
			const raw = instance?.getTemplateJson?.();
			if (raw === null || raw === undefined) return null;
			return typeof raw === 'string' ? raw : JSON.stringify(raw);
		} catch (error) {
			console.error('[PrintTemplateDesigner] getTemplateJson failed:', error);
			return null;
		}
	}

	async function handlePreview(): Promise<void> {
		if (previewLoading) return;
		const json = currentTemplateJson();
		if (!json) {
			toast.error(tk('designerNotReady'));
			return;
		}
		previewOpen = true;
		previewLoading = true;
		previewHtml = '';
		previewError = '';
		try {
			const [{ renderHtmlPages, browserCodeRenderer }, { default: DOMPurify }] = await Promise.all([
				import('@go-wind/print-canvas'),
				import('dompurify'),
			]);
			const result = await renderHtmlPages(
				JSON.parse(json),
				parseSample(sampleData),
				window.location.origin,
				browserCodeRenderer,
			);
			previewHtml = DOMPurify.sanitize(result.html);
		} catch (error) {
			console.error('[PrintTemplateDesigner] render preview failed:', error);
			previewError =
				(error instanceof Error && error.message) || tk('renderFailed');
			toast.error(previewError);
		} finally {
			previewLoading = false;
		}
	}

	function handlePreviewPrint(): void {
		previewFrame?.contentWindow?.print();
	}

	async function handleSave(): Promise<void> {
		if (saving) return;
		if (!name.trim()) {
			toast.error(`${tk('name')} ${tk('requiredSuffix')}`);
			return;
		}
		if (!code.trim()) {
			toast.error(`${tk('code')} ${tk('requiredSuffix')}`);
			return;
		}
		const json = currentTemplateJson();
		if (!json) {
			toast.error(tk('designerNotReady'));
			return;
		}
		saving = true;
		try {
			const redundant = extractRedundant(json);
			const data: Record<string, unknown> = {
				name: name.trim(),
				code: code.trim(),
				resourceKey: resourceKey.trim(),
				payload: json,
				paperSize: redundant.paperSize || paperSize,
				orientation: redundant.orientation || orientation,
				isEnabled,
				sortOrder: Number(sortOrder ?? 100),
			};
			if (mode === 'edit' && template?.id) {
				await apiClient.printTemplateService.Update({
					id: String(template.id),
					data: data as never,
					updateMask: makeUpdateMask(Object.keys(data)),
				} as never);
				toast.success(tk('updateSuccess'));
			} else {
				await apiClient.printTemplateService.Create({
					data: { ...data, isBuiltIn: false } as never,
				} as never);
				toast.success(tk('createSuccess'));
			}
			open = false;
			onSaved?.();
		} catch (error) {
			console.error('[PrintTemplateDesigner] save failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			saving = false;
		}
	}
</script>

<div class="contents">
	{#if open}
		<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-2">
			<div class="flex h-[96vh] w-[96vw] flex-col overflow-hidden rounded-xl border bg-card shadow-lg">
				<div class="flex items-center justify-between border-b px-4 py-3">
					<div class="text-sm font-semibold text-gowind-primary">{title}</div>
					<button
						type="button"
						class="rounded-md p-1 text-gowind-secondary hover:bg-muted"
						aria-label={tc('actions.close')}
						onclick={() => (open = false)}
						disabled={saving}
					>
						<AppIcon name="x" size={16} />
					</button>
				</div>

				<div class="grid grid-cols-2 gap-3 border-b px-4 py-3 md:grid-cols-6">
					<label class="flex flex-col gap-1 md:col-span-2">
						<span class="text-xs text-gowind-secondary">{tk('name')}</span>
						<input
							class="h-8 rounded-md border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
							bind:value={name}
							disabled={saving}
						/>
					</label>
					<label class="flex flex-col gap-1 md:col-span-2">
						<span class="text-xs text-gowind-secondary">{tk('code')}</span>
						<input
							class="h-8 rounded-md border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
							placeholder="biz.order.a4"
							bind:value={code}
							disabled={saving || mode === 'edit'}
						/>
					</label>
					<label class="flex flex-col gap-1">
						<span class="text-xs text-gowind-secondary">{tk('paperSize')}</span>
						<select
							class="h-8 rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
							bind:value={paperSize}
							disabled={saving}
						>
							{#each ['A4', 'A3', 'A5', 'Letter', 'Legal'] as size (size)}
								<option value={size}>{size}</option>
							{/each}
						</select>
					</label>
					<label class="flex flex-col gap-1">
						<span class="text-xs text-gowind-secondary">{tk('orientation')}</span>
						<select
							class="h-8 rounded-md border border-input bg-background px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
							bind:value={orientation}
							disabled={saving}
						>
							<option value="portrait">{tk('portrait')}</option>
							<option value="landscape">{tk('landscape')}</option>
						</select>
					</label>
					<label class="flex items-center gap-2 text-xs md:col-span-1">
						<input type="checkbox" bind:checked={isEnabled} disabled={saving} />
						<span>{tk('isEnabled')}</span>
					</label>
					<label class="flex flex-col gap-1 md:col-span-1">
						<span class="text-xs text-gowind-secondary">{tk('sortOrder')}</span>
						<input
							class="h-8 rounded-md border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
							type="number"
							min="0"
							bind:value={sortOrder}
							disabled={saving}
						/>
					</label>
					<label class="flex flex-col gap-1 md:col-span-3">
						<span class="text-xs text-gowind-secondary">{tk('resourceKey')}</span>
						<input
							class="h-8 rounded-md border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
							placeholder="system/user"
							bind:value={resourceKey}
							disabled={saving}
						/>
					</label>
					<label class="flex flex-col gap-1 md:col-span-3" title={tk('sampleDataTip')}>
						<span class="text-xs text-gowind-secondary">{tk('sampleData')}</span>
						<input
							class="h-8 rounded-md border border-input bg-background px-2.5 font-mono text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
							placeholder={'{"order":{"no":"SO-001","items":[{"sku":"A1","qty":2}]}}'}
							bind:value={sampleData}
							disabled={saving}
						/>
					</label>
				</div>

				<div class="min-h-0 flex-1 bg-background p-2">
					<div class="h-full overflow-hidden rounded-lg border">
						{#if initialTemplate === null}
							<div class="flex h-full items-center justify-center text-sm text-gowind-secondary">
								{tc('crud.loading')}
							</div>
						{:else}
							{#key canvasKey}
								<VueIsland
									loader={loadPrintDesigner}
									props={{
										isEdit: true,
										showHelp: false,
										initialTemplate,
										fields: templateFields,
										style: 'display: block; height: 100%',
									}}
									events={{ save: () => void handleSave() }}
									onready={(api) => (islandApi = api)}
									class="h-full w-full"
								/>
							{/key}
						{/if}
					</div>
				</div>

				<div class="flex justify-end gap-2 border-t px-4 py-3">
					<Button variant="outline" onclick={handlePreview} disabled={previewLoading || saving}>
						<AppIcon name="eye" size={14} />
						{tk('preview')}
					</Button>
					<Button variant="outline" onclick={() => (open = false)} disabled={saving}>
						{tc('actions.cancel')}
					</Button>
					<Button onclick={handleSave} disabled={saving}>
						{saving ? tc('crud.loading') : tc('actions.save')}
					</Button>
				</div>
			</div>
		</div>

		{#if previewOpen}
			<div class="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 p-3">
				<div
					role="dialog"
					aria-modal="true"
					aria-label={tk('previewTitle')}
					class="flex max-h-[92vh] w-[86vw] max-w-[1200px] flex-col overflow-hidden rounded-xl border bg-card shadow-lg"
				>
					<div class="flex items-center justify-between border-b px-4 py-3">
						<div class="text-sm font-semibold text-gowind-primary">{tk('previewTitle')}</div>
						<button
							type="button"
							class="rounded-md p-1 text-gowind-secondary hover:bg-muted"
							aria-label={tc('actions.close')}
							onclick={() => (previewOpen = false)}
						>
							<AppIcon name="x" size={16} />
						</button>
					</div>
					<div class="min-h-0 flex-1 overflow-auto bg-muted/40 p-3">
						{#if previewLoading}
							<div class="py-10 text-center text-sm text-gowind-secondary">{tk('rendering')}</div>
						{:else if previewError}
							<div class="py-10 text-center text-sm text-destructive">{previewError}</div>
						{:else}
							<iframe
								bind:this={previewFrame}
								title="print-preview"
								srcdoc={previewHtml}
								class="h-[68vh] w-full rounded-md border bg-white"
							></iframe>
						{/if}
					</div>
					<div class="flex justify-end gap-2 border-t px-4 py-3">
						<Button variant="outline" onclick={() => (previewOpen = false)}>
							{tc('actions.close')}
						</Button>
						<Button onclick={handlePreviewPrint} disabled={previewLoading || !!previewError || !previewHtml}>
							<AppIcon name="printer" size={14} />
							{tk('print')}
						</Button>
					</div>
				</div>
			</div>
		{/if}
	{/if}
</div>

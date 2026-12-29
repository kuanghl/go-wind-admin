import { toast } from 'svelte-sonner';
import { PaginationQuery } from '@go-wind/admin-core';
import { renderHtmlPages, browserCodeRenderer } from '@go-wind/print-core/browser';
import { getPaperDimensions } from '@go-wind/print-core/designer';
import DOMPurify from 'dompurify';
import type { printservicev1_PrintTemplate } from '#api/generated/admin/service/v1/index.js';
import { apiClient } from '#api/client.js';
import { getErrorMsg } from '#lib/core/errors.js';
import { t } from '#lib/core/i18n.svelte.js';

type PrintData = Record<string, unknown> | Record<string, unknown>[];

export const printDialog = $state({
	open: false,
	loading: false,
	rendering: false,
	templates: [] as printservicev1_PrintTemplate[],
	selectedId: '',
	html: '',
	data: {} as PrintData,
	lastTemplate: null as printservicev1_PrintTemplate | null,
	serverPdfLoading: false,
});

let renderSeq = 0;

const tk = (key: string) => t(`pages.printTemplate.${key}`);

async function loadTemplates(resourceKey: string): Promise<printservicev1_PrintTemplate[]> {
	const query = new PaginationQuery({ paging: { page: 1, pageSize: 100 } });
	const resp = await apiClient.printTemplateService.List(query.toRawParams() as never);
	const enabled = ((resp.items ?? []) as printservicev1_PrintTemplate[]).filter(
		(item) => item.isEnabled !== false,
	);
	const exact = enabled.filter((item) => item.resourceKey === resourceKey);
	const generic = enabled.filter((item) => !item.resourceKey);
	return [...exact, ...generic];
}

async function renderPreview(
	tpl: printservicev1_PrintTemplate,
	token = ++renderSeq,
): Promise<void> {
	printDialog.rendering = true;
	try {
		const result = await renderHtmlPages(
			JSON.parse(tpl.payload || '{}'),
			printDialog.data as Record<string, unknown>,
			window.location.origin,
			browserCodeRenderer,
		);
		if (token !== renderSeq) return;
		printDialog.html = DOMPurify.sanitize(result.html);
		printDialog.lastTemplate = tpl;
	} catch (error) {
		if (token !== renderSeq) return;
		console.error('[PrintDialog] render preview failed:', error);
		toast.error(getErrorMsg(error) || tk('renderFailed'));
	} finally {
		if (token === renderSeq) printDialog.rendering = false;
	}
}

export async function openPrintDialog(resourceKey: string, data: PrintData): Promise<void> {
	printDialog.data = Array.isArray(data) ? data : { ...data };
	printDialog.open = true;
	printDialog.loading = true;
	printDialog.rendering = false;
	printDialog.templates = [];
	printDialog.selectedId = '';
	printDialog.html = '';
	printDialog.lastTemplate = null;
	const seq = ++renderSeq;
	try {
		const list = await loadTemplates(resourceKey);
		if (seq !== renderSeq) return;
		printDialog.templates = list;
		if (list.length > 0 && list[0].id) {
			printDialog.selectedId = list[0].id;
			await renderPreview(list[0], seq);
		}
	} catch (error) {
		console.error('[PrintDialog] load templates failed:', error);
		toast.error(getErrorMsg(error) || tk('renderFailed'));
	} finally {
		if (seq === renderSeq) printDialog.loading = false;
	}
}

export async function selectPrintTemplate(id: string): Promise<void> {
	printDialog.selectedId = id;
	const tpl = printDialog.templates.find((item) => item.id === id);
	if (tpl) await renderPreview(tpl, ++renderSeq);
}

export function closePrintDialog(): void {
	renderSeq += 1;
	printDialog.open = false;
	printDialog.rendering = false;
	printDialog.loading = false;
}

export async function downloadServerPdf(): Promise<void> {
	const html = printDialog.html;
	const tpl = printDialog.lastTemplate;
	if (!html || !tpl || printDialog.serverPdfLoading) return;
	printDialog.serverPdfLoading = true;
	try {
		let payloadTpl: Record<string, unknown> = {};
		try {
			payloadTpl = JSON.parse(tpl.payload || '{}') as Record<string, unknown>;
		} catch (parseError) {
			console.warn('[PrintDialog] invalid template payload, fallback to A4:', parseError);
		}
		const dims = getPaperDimensions(payloadTpl as never);
		const resp = await apiClient.printTemplateService.RenderPdf({
			html,
			filename: `${tpl.code || 'print'}-${Date.now()}`,
			paperWidthMm: dims.width,
			paperHeightMm: dims.height,
			landscape: false,
			background: true,
			templateCode: tpl.code,
			printData: JSON.stringify(printDialog.data),
		});
		const bin = atob(String(resp.pdf ?? ''));
		const bytes = new Uint8Array(bin.length);
		for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
		const blob = new Blob([bytes], { type: 'application/pdf' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = resp.filename || 'print.pdf';
		a.click();
		URL.revokeObjectURL(url);
	} catch (error) {
		console.error('[PrintDialog] server PDF failed:', error);
		toast.error(getErrorMsg(error) || tk('serverPdfFailed'));
	} finally {
		printDialog.serverPdfLoading = false;
	}
}

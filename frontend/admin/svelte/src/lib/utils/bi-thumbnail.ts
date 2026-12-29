/**
 * BI 仪表盘缩略图（宿主缝合层）：设计器画布 → PNG → 上传 → 稳定存储路径。
 * 捕获组合 .bi-designer__card 卡片底色 + 标题 + ECharts canvas；上传走 JSON+base64。
 */
import { uploadFile } from '#api/hooks/file.js';

const THUMBNAIL_DIRECTORY = 'bi/thumbnails';
const CAPTURE_MAX_WIDTH = 520;

export function captureBiThumbnail(
	container: HTMLElement | null,
	maxWidth = CAPTURE_MAX_WIDTH,
): string | null {
	const canvasEl = container?.querySelector<HTMLElement>('.bi-designer__canvas');
	if (!canvasEl) return null;
	const cards = canvasEl.querySelectorAll<HTMLElement>('.bi-designer__card');
	if (!cards.length) return null;

	const root = canvasEl.getBoundingClientRect();
	if (root.width < 10 || root.height < 10) return null;

	const scale = Math.min(1, maxWidth / root.width);
	const out = document.createElement('canvas');
	out.width = Math.max(1, Math.round(root.width * scale));
	out.height = Math.max(1, Math.round(root.height * scale));
	const ctx = out.getContext('2d');
	if (!ctx) return null;
	ctx.scale(scale, scale);

	let bg = '';
	let el: HTMLElement | null = canvasEl;
	while (el && bg === '') {
		const c = getComputedStyle(el).backgroundColor;
		if (c && c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent') bg = c;
		el = el.parentElement;
	}
	ctx.fillStyle = bg || '#ffffff';
	ctx.fillRect(0, 0, root.width, root.height);

	cards.forEach((card) => {
		const r = card.getBoundingClientRect();
		const x = r.left - root.left;
		const y = r.top - root.top;
		const cs = getComputedStyle(card);

		ctx.save();
		const radius = parseFloat(cs.borderRadius) || 8;
		ctx.beginPath();
		if (typeof ctx.roundRect === 'function') {
			ctx.roundRect(x, y, r.width, r.height, radius);
		} else {
			ctx.rect(x, y, r.width, r.height);
		}
		if (cs.backgroundColor && cs.backgroundColor !== 'rgba(0, 0, 0, 0)') {
			ctx.fillStyle = cs.backgroundColor;
			ctx.fill();
		}
		ctx.restore();

		const titleEl = card.querySelector<HTMLElement>('.bi-designer__card-title');
		if (titleEl) {
			const tr = titleEl.getBoundingClientRect();
			const tcs = getComputedStyle(titleEl);
			ctx.save();
			ctx.fillStyle = tcs.color;
			ctx.font = `${tcs.fontWeight} ${tcs.fontSize} ${tcs.fontFamily}`;
			ctx.textBaseline = 'middle';
			ctx.fillText(
				titleEl.textContent?.trim() ?? '',
				tr.left - root.left,
				tr.top - root.top + tr.height / 2,
			);
			ctx.restore();
		}

		const chart = card.querySelector('canvas');
		if (chart) {
			const cr = chart.getBoundingClientRect();
			ctx.drawImage(chart, cr.left - root.left, cr.top - root.top, cr.width, cr.height);
		}
	});

	return out.toDataURL('image/png');
}

/** 上传缩略图 dataURL，返回稳定存储路径（/bucket/object） */
export async function uploadBiThumbnail(dataUrl: string): Promise<string | null> {
	const blob = await (await fetch(dataUrl)).blob();
	const file = new File([blob], 'thumbnail.png', { type: 'image/png' });
	const resp = (await uploadFile('', THUMBNAIL_DIRECTORY, file)) as
		| { publicUrl?: string }
		| undefined;

	const url = resp?.publicUrl;
	if (!url) return null;

	if (url.includes('/admin/v1/file/image')) {
		const q = url.indexOf('?');
		if (q >= 0) {
			const path = new URLSearchParams(url.slice(q + 1)).get('path');
			if (path) return path;
		}
		return null;
	}
	return url;
}

import { apiClient } from '#api/client.js';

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

/** 上传文件（JSON 形态：bytes 走 base64，kratos 未注册 form-data codec） */
export async function uploadFile(
	bucketName: string,
	fileDirectory: string,
	fileData: File,
	method: 'post' | 'put' = 'post',
): Promise<{ objectName?: string; publicUrl?: string }> {
	const file = await fileToBase64(fileData);
	const request = {
		file,
		mime: fileData.type,
		size: String(fileData.size),
		sourceFileName: fileData.name,
		storageObject: { bucketName, fileDirectory },
	};
	return method === 'put'
		? apiClient.fileTransferService.PutUploadFile(request)
		: apiClient.fileTransferService.PostUploadFile(request);
}

/** 下载文件：优先走后端预签名 URL，无 URL 时按 base64 内容下载 */
export async function downloadFile(
	bucketName: string,
	objectName: string,
	preferPresignedUrl = true,
): Promise<void> {
	const resp = await apiClient.fileTransferService.DownloadFile({
		storageObject: { bucketName, objectName },
		preferPresignedUrl,
	});
	const url = resp.downloadUrl || '';

	const triggerDownload = (href: string) => {
		const a = document.createElement('a');
		a.href = href;
		a.target = '_blank';
		a.download = objectName || 'download';
		document.body.append(a);
		a.click();
		a.remove();
	};

	if (url) {
		triggerDownload(url);
		return;
	}

	const contentType = 'application/octet-stream';
	const payload = (resp as unknown as Record<string, unknown>).file;
	if (typeof payload !== 'string' || !payload) return;

	const maybeBase64 = payload.includes('base64,') ? payload.split('base64,')[1] : payload;
	let base64 = (maybeBase64 ?? '').replaceAll(/\s+/g, '');
	base64 = base64.replaceAll('-', '+').replaceAll('_', '/');
	while (base64.length % 4 !== 0) base64 += '=';

	let binary: string;
	try {
		binary = atob(base64);
	} catch (error) {
		console.error('[File] base64 decode failed, skip download:', error);
		return;
	}
	const arr = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) arr[i] = binary.codePointAt(i) ?? 0;
	const objectUrl = URL.createObjectURL(new Blob([arr], { type: contentType }));
	const a = document.createElement('a');
	a.href = objectUrl;
	a.download = objectName || 'download';
	document.body.append(a);
	a.click();
	a.remove();
	URL.revokeObjectURL(objectUrl);
}

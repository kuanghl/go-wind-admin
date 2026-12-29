/**
 * ApiClient 单例：把 @go-wind/admin-core 的 requestApi 适配为生成代码的 ClientTransport。
 * token 注入、401 刷新、错误拦截、验证码 Header 全部沿用 RequestClient 管线。
 */
import { consumeCaptchaHeaders, requestApi } from '@go-wind/admin-core';
import { type ClientTransport, createApiClient } from '#api/generated/admin/service/v1/index.js';

const transport: ClientTransport = {
	unary(path, method, body) {
		const headers = consumeCaptchaHeaders() ?? undefined;
		return requestApi({ body, headers, method, path });
	},
	serverStream(path) {
		throw new Error(`serverStream not supported via ApiClient: ${path}`);
	},
	byteStream(path) {
		throw new Error(`byteStream not supported via ApiClient: ${path}`);
	},
	duplexStream(path) {
		throw new Error(`duplexStream not supported via ApiClient: ${path}`);
	},
};

export const apiClient = createApiClient(transport);

/** 通用路径请求（BI api 数据集等需要直连管理 API 路径的场景） */
export function requestPath(
	path: string,
	method: 'GET' | 'POST' | 'PUT' | 'DELETE' | string = 'GET',
	body?: unknown,
): Promise<unknown> {
	const headers = consumeCaptchaHeaders() ?? undefined;
	const payload = body === undefined || body === null
		? null
		: typeof body === 'string'
			? body
			: JSON.stringify(body);
	return requestApi({ body: payload, headers, method, path });
}

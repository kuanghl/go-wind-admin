/**
 * BI api 型数据集的宿主取数 resolver——schema 与渲染器不认识 HTTP，
 * 这份文件是宿主与 BI 库的唯一缝合处。
 * params: path (必填), method (GET 默认 | POST), query, body, itemsKey (默认 items)
 */
import type { BiDatasetResolver } from '@go-wind/bi-core';
import { requestPath } from '#api/client.js';

interface BiApiDatasetParams {
	path?: string;
	method?: 'GET' | 'POST';
	query?: Record<string, unknown>;
	body?: Record<string, unknown>;
	itemsKey?: string;
}

const genericApiResolver: BiDatasetResolver = async (_dataset, params) => {
	const cfg = (params ?? {}) as BiApiDatasetParams;
	if (!cfg.path) {
		throw new Error(
			'api dataset has no api.params.path — e.g. {"path":"/admin/v1/users"}',
		);
	}

	let path = cfg.path;
	if (cfg.query) {
		const qs = new URLSearchParams(
			Object.entries(cfg.query).map(([k, v]) => [k, String(v)]),
		).toString();
		if (qs) path += (path.includes('?') ? '&' : '?') + qs;
	}

	const method = cfg.method ?? 'GET';
	const resp = (await requestPath(
		path,
		method,
		method === 'POST' ? (cfg.body ?? {}) : undefined,
	)) as Record<string, unknown> | undefined;

	const key = cfg.itemsKey ?? 'items';
	const rows = resp?.[key];
	if (!Array.isArray(rows)) {
		const keys = resp ? Object.keys(resp).join(', ') : '(empty)';
		throw new Error(`response has no array field "${key}" (keys: ${keys})`);
	}
	return rows;
};

export function createBiResolvers(
	specific: Record<string, BiDatasetResolver> = {},
): Record<string, BiDatasetResolver> {
	return new Proxy(specific, {
		get(target, prop) {
			if (typeof prop !== 'string') return undefined;
			return target[prop] ?? genericApiResolver;
		},
	});
}

export const biResolvers: Record<string, BiDatasetResolver> = createBiResolvers();

import { browser } from '$app/env';
import { env } from './env';

const STORAGE_KEY = `${env.namespace}:svelte:tenant-impersonate`;

export const tenantState = $state<{ tenantId: string | null; tenantName: string }>({
	tenantId: null,
	tenantName: '',
});

export function initTenant(): void {
	if (!browser) return;
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (!raw) return;
		try {
			const parsed = JSON.parse(raw) as { tenantId?: string; tenantName?: string };
			if (parsed?.tenantId) {
				tenantState.tenantId = parsed.tenantId;
				tenantState.tenantName = parsed.tenantName ?? '';
			}
		} catch {
			// 兼容旧版纯字符串存储
			tenantState.tenantId = raw;
		}
	} catch (error) {
		console.warn('[tenant] load failed:', error);
	}
}

export function setImpersonateTenant(tenantId: string | null, tenantName = ''): void {
	tenantState.tenantId = tenantId || null;
	tenantState.tenantName = tenantId ? tenantName : '';
	if (!browser) return;
	try {
		if (tenantState.tenantId) {
			localStorage.setItem(
				STORAGE_KEY,
				JSON.stringify({ tenantId: tenantState.tenantId, tenantName: tenantState.tenantName }),
			);
		} else {
			localStorage.removeItem(STORAGE_KEY);
		}
	} catch (error) {
		console.warn('[tenant] persist failed:', error);
	}
}

export function clearTenant(): void {
	setImpersonateTenant(null, '');
}

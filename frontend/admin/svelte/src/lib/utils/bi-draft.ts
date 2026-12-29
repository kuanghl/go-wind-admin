import { auth } from '#lib/core/auth.svelte.js';
import { tenantState } from '#lib/core/tenant.svelte.js';

/** BI 本地草稿存储键：按生效租户 + 当前用户隔离 */
export function biDraftStorageKey(): string {
	const uid = auth.userInfo?.id != null ? String(auth.userInfo.id) : 'anonymous';
	const tid =
		tenantState.tenantId ||
		(auth.userInfo?.tenantId && auth.userInfo.tenantId !== '0'
			? auth.userInfo.tenantId
			: '-');
	return `bi:schema:draft:${tid}:${uid}`;
}

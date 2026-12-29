import { auth } from './auth.svelte';

const SUPER_ADMIN = '*:*:*';

/** 混合权限判断：authority 数组可含角色码与权限码；空/缺省 = 登录即可访问 */
export function hasAccess(authority?: string[] | null): boolean {
	if (!authority || authority.length === 0) return true;
	const granted = new Set([...auth.permissions, ...auth.roles]);
	if (granted.has(SUPER_ADMIN)) return true;
	return authority.some((code) => granted.has(code));
}

export function hasAccessByCodes(codes?: string[] | null): boolean {
	if (!codes || codes.length === 0) return true;
	if (auth.permissions.includes(SUPER_ADMIN)) return true;
	return codes.some((code) => auth.permissions.includes(code) || auth.roles.includes(code));
}

export function isFieldHidden(resource: string, field: string): boolean {
	if (auth.permissions.includes(SUPER_ADMIN)) return false;
	const flat = `${resource}.${field}`;
	return auth.hiddenFields.includes(flat) || auth.hiddenFields.includes(field);
}

/**
 * 路由守卫辅助：
 * - 未登录跳 /auth/login?redirect=
 * - MFA 挑战跳 /auth/mfa-challenge
 * - GuestGuard 只允许同源相对路径（拒绝 //evil.com、https://evil.com 等开放重定向）
 */
export const DEFAULT_HOME_PATH = '/analytics';

export function isSafeRedirect(raw: string | null | undefined): raw is string {
	return !!raw && raw.startsWith('/') && !raw.startsWith('//') && !raw.startsWith('/\\');
}

export function resolveSafeRedirect(raw: string | null | undefined, fallback = DEFAULT_HOME_PATH): string {
	return isSafeRedirect(raw) ? raw : fallback;
}

export function loginUrlWithRedirect(pathname: string, search = ''): string {
	return `/auth/login?redirect=${encodeURIComponent(pathname + search)}`;
}

export function mfaChallengePath(): string {
	return '/auth/mfa-challenge';
}

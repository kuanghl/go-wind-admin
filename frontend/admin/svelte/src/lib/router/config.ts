import type { Component } from 'svelte';
import LoginPage from '#lib/pages/core/auth/login/index.svelte';
import MfaChallengePage from '#lib/pages/core/auth/mfa-challenge/index.svelte';
import SsoCallbackPage from '#lib/pages/core/auth/sso-callback/index.svelte';
import ForgotPasswordPage from '#lib/pages/core/auth/forgot-password/index.svelte';

export type ErrorCode = '401' | '403' | '404' | '500' | 'offline' | 'comingSoon';

/** 认证路由（不受 AuthGuard 约束，Guest 仅允许同源安全 redirect） */
export const AUTH_PAGES: Record<string, Component | undefined> = {
	'/auth/login': LoginPage,
	'/auth/mfa-challenge': MfaChallengePage,
	'/auth/sso/callback': SsoCallbackPage,
	'/auth/forgot-password': ForgotPasswordPage,
};

/** 错误页路径 → 错误码映射 */
export const ERROR_PATHS: Record<string, ErrorCode> = {
	'/401': '401',
	'/403': '403',
	'/404': '404',
	'/500': '500',
	'/offline': 'offline',
	'/coming-soon': 'comingSoon',
};

export function isAuthPath(pathname: string): boolean {
	return pathname.startsWith('/auth/');
}

export function errorCodeForPath(pathname: string): ErrorCode | undefined {
	return ERROR_PATHS[pathname];
}

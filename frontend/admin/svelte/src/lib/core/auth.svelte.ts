import { browser } from '$app/env';
import { goto } from '$app/navigation';
import { encryptPasswordEnvelope, setCaptchaHeaders } from '@go-wind/admin-core';
import type {
	authenticationservicev1_LoginResponse,
	identityservicev1_User,
} from '#api/generated/admin/service/v1/index.js';
import {
	loginRequest,
	logoutRequest,
	refreshTokenRequest,
	ssoLoginRequest,
	verifyMfaRequest,
} from '#api/hooks/auth.js';
import { fetchMyPermissionCode } from '#api/hooks/admin-portal.js';
import { fetchUserProfile } from '#api/hooks/user-profile.js';
import { clearDictionaries, preloadDictionaries } from './dict.svelte.js';
import { env } from './env';
import { clearTenant } from './tenant.svelte';
import { clearCachedPages } from '#lib/stores/keepalive.svelte.js';
import { connectSse, disconnectSse, reconnectSse } from './sse';

interface AuthState {
	accessToken: string | null;
	mfaOperationId: string | null;
	userInfo: identityservicev1_User | null;
	roles: string[];
	permissions: string[];
	hiddenFields: string[];
	ready: boolean;
	loginLoading: boolean;
}

export const auth = $state<AuthState>({
	accessToken: null,
	mfaOperationId: null,
	userInfo: null,
	roles: [],
	permissions: [],
	hiddenFields: [],
	ready: false,
	loginLoading: false,
});

let refreshTimer: ReturnType<typeof setTimeout> | null = null;

function clearRefreshTimer(): void {
	if (refreshTimer !== null) {
		clearTimeout(refreshTimer);
		refreshTimer = null;
	}
}

function scheduleRefresh(expiresIn?: string | number): void {
	clearRefreshTimer();
	const seconds = Number(expiresIn);
	if (!Number.isFinite(seconds) || seconds <= 0) return;
	const delay = Math.max(15, seconds * 0.8) * 1000;
	refreshTimer = setTimeout(async () => {
		try {
			await refreshAccessToken();
		} catch (error) {
			console.error('[auth] scheduled refresh failed:', error);
			forceLogout();
		}
	}, delay);
}

function getRefreshExpireAt(): number | null {
	const match = document.cookie.split('; ').find((row) => row.startsWith('refresh_exp='));
	if (!match) return null;
	const value = Number(match.split('=')[1]);
	if (!Number.isFinite(value) || value <= 0) return null;
	return value * 1000;
}

export async function loadUserContext(): Promise<void> {
	const [profile, permission] = await Promise.all([fetchUserProfile(), fetchMyPermissionCode()]);
	auth.userInfo = profile ?? null;
	auth.roles = profile?.roles ?? [];
	auth.permissions = permission?.codes ?? [];
	auth.hiddenFields = permission?.hiddenFields ?? [];
	void preloadDictionaries();
}

async function applyLoginResponse(
	resp: authenticationservicev1_LoginResponse,
): Promise<{ mfaRequired: boolean }> {
	if (resp.mfa_operation_id && !resp.access_token) {
		auth.mfaOperationId = resp.mfa_operation_id;
		return { mfaRequired: true };
	}
	if (!resp.access_token) {
		throw new Error('登录响应缺少 access_token');
	}
	auth.accessToken = resp.access_token;
	auth.mfaOperationId = null;
	await loadUserContext();
	connectSse();
	scheduleRefresh(resp.expires_in);
	return { mfaRequired: false };
}

export async function login(
	params: { username?: string; password?: string; tenant_code?: string },
	captcha?: { id: string; value: string },
): Promise<{ mfaRequired: boolean }> {
	auth.loginLoading = true;
	try {
		if (captcha) {
			setCaptchaHeaders(captcha.id, captcha.value);
		}
		const encrypted = await encryptPasswordEnvelope(params.password ?? '', env.passwordRsaPub);
		const resp = await loginRequest({
			username: params.username,
			password: encrypted,
			tenant_code: params.tenant_code,
			grant_type: 'password',
			client_type: 'admin',
		});
		return await applyLoginResponse(resp);
	} finally {
		auth.loginLoading = false;
	}
}

export async function verifyMfa(
	code: string,
	mode: 'totp' | 'backup' = 'totp',
): Promise<{ mfaRequired: boolean }> {
	const operationId = auth.mfaOperationId;
	if (!operationId) throw new Error('缺少 MFA 挑战标识');
	const resp = await verifyMfaRequest(
		mode === 'backup'
			? { operationId, backupCode: code }
			: { operationId, totpCode: code },
	);
	return applyLoginResponse(resp);
}

export async function completeSsoLogin(
	code: string,
	state: string,
): Promise<{ mfaRequired: boolean }> {
	const resp = await ssoLoginRequest(code, state);
	return applyLoginResponse(resp);
}

async function doRefresh() {
	const resp = await refreshTokenRequest();
	if (!resp.access_token) throw new Error('刷新令牌响应缺少 access_token');
	auth.accessToken = resp.access_token;
	return resp;
}

/** RequestClient 401 刷新回调：返回新的 access token */
export async function refreshAccessToken(): Promise<string> {
	const resp = await doRefresh();
	reconnectSse();
	scheduleRefresh(resp.expires_in);
	return resp.access_token as string;
}

function clearAuth(): void {
	auth.accessToken = null;
	auth.mfaOperationId = null;
	auth.userInfo = null;
	auth.roles = [];
	auth.permissions = [];
	auth.hiddenFields = [];
	clearRefreshTimer();
	disconnectSse();
	clearTenant();
	clearCachedPages();
	clearDictionaries();
}

export function forceLogout(): void {
	clearAuth();
	if (browser && !window.location.pathname.startsWith('/auth/')) {
		const redirect = encodeURIComponent(window.location.pathname + window.location.search);
		void goto(`/auth/login?redirect=${redirect}`, { replace: true });
	}
}

export async function logout(redirect = true): Promise<void> {
	try {
		await logoutRequest();
	} catch (error) {
		console.warn('[auth] logout request failed:', error);
	}
	clearAuth();
	if (redirect && browser) {
		await goto('/auth/login', { replace: true });
	}
}

/** 应用启动时的静默会话恢复（access token 仅内存，refresh token 走 HttpOnly Cookie） */
export async function initAuthRestore(): Promise<void> {
	if (!browser) return;
	try {
		const refreshExpireAt = getRefreshExpireAt();
		if (!refreshExpireAt || refreshExpireAt <= Date.now()) return;

		let resp: Awaited<ReturnType<typeof doRefresh>>;
		try {
			resp = await doRefresh();
		} catch (error) {
			console.error('[Bootstrap] silent restore failed (refresh cookie 可能无效或过期):', error);
			return;
		}

		let restored = false;
		let lastError: unknown = null;
		for (let attempt = 1; attempt <= 3 && !restored; attempt += 1) {
			try {
				await loadUserContext();
				restored = true;
			} catch (error) {
				lastError = error;
				console.error(
					`[Bootstrap] silent restore: fetch user context failed (attempt ${attempt}/3):`,
					error,
				);
				if (attempt < 3) {
					await new Promise((resolve) => setTimeout(resolve, 400));
				}
			}
		}

		if (restored) {
			connectSse();
			scheduleRefresh(resp.expires_in);
			console.info('[Bootstrap] session silently restored via refresh cookie');
		} else {
			console.error('[Bootstrap] silent restore: user context unavailable, forcing logout:', lastError);
			forceLogout();
		}
	} finally {
		auth.ready = true;
	}
}

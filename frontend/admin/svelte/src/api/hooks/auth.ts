import { apiClient } from '#api/client.js';
import type {
	authenticationservicev1_LoginRequest,
	authenticationservicev1_VerifyMFAChallengeRequest,
} from '#api/generated/admin/service/v1/index.js';

export async function fetchGenerateCaptcha() {
	return apiClient.authenticationService.GenerateCaptcha({});
}

export async function loginRequest(request: authenticationservicev1_LoginRequest) {
	return apiClient.authenticationService.Login(request);
}

export async function logoutRequest() {
	return apiClient.authenticationService.Logout({});
}

export async function refreshTokenRequest() {
	return apiClient.authenticationService.RefreshToken({ grant_type: 'refresh_token' });
}

export async function verifyMfaRequest(request: authenticationservicev1_VerifyMFAChallengeRequest) {
	return apiClient.mfaService.VerifyMFAChallenge(request);
}

export async function ssoEnabled(): Promise<boolean> {
	try {
		const resp = await apiClient.authenticationService.GetSsoLoginInfo({});
		return !!resp.enabled;
	} catch (error) {
		// 非关键路径：未配置 SSO 或探测失败都不显示按钮
		console.warn('[sso] probe failed:', error);
		return false;
	}
}

export async function startSsoLogin(): Promise<void> {
	const resp = await apiClient.authenticationService.GetSsoLoginUrl({});
	if (!resp.authorizationUrl) {
		throw new Error('SSO authorization url is empty');
	}
	window.location.assign(resp.authorizationUrl);
}

export async function ssoLoginRequest(code: string, state: string) {
	return apiClient.authenticationService.SsoLogin({ code, state });
}

export async function fetchTenantBranding(code: string): Promise<{
	found: boolean;
	name: string;
	logoUrl: string;
}> {
	const resp = await apiClient.authenticationService.GetTenantBranding({ code });
	return {
		found: !!resp.found,
		name: resp.name ?? '',
		logoUrl: resp.logoUrl ?? '',
	};
}

export async function forgotPasswordRequest(identifier: string) {
	return apiClient.authenticationService.ForgotPassword({ identifier });
}

export async function resetPasswordByCodeRequest(req: { code?: string; identifier?: string; new_password?: string }) {
	return apiClient.authenticationService.ResetPasswordByCode(req);
}

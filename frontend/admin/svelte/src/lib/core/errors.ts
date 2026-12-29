import type { HttpResponse } from '@go-wind/admin-core';
import { exists, t } from './i18n.svelte';

function isLoginRequest(error: unknown): boolean {
	const url =
		error && typeof error === 'object' && 'response' in error
			? (error as { response?: { config?: { url?: string } } }).response?.config?.url
			: undefined;
	return url === '/admin/v1/login' || (url ?? '').startsWith('/admin/v1/login?');
}

export function extractErrorReason(error: unknown): string | undefined {
	if (!error || typeof error !== 'object') return undefined;
	const direct = (error as { reason?: unknown }).reason;
	if (typeof direct === 'string' && direct) return direct;
	if ('response' in error) {
		const data = (error as { response?: { data?: Partial<HttpResponse> } }).response?.data;
		if (data?.reason) return data.reason;
	}
	return undefined;
}

/**
 * 错误提示文本：基于后端 reason 字段经 i18n 翻译（宿主 errors 命名空间优先）。
 */
export function getErrorMsg(error: unknown): string {
	const i18nPrefix = 'request.';

	const errStr = String(error ?? '');
	if (errStr.includes('Network Error')) {
		return t(i18nPrefix + 'error.networkError', undefined, { ns: 'common' });
	}

	if (
		error &&
		typeof error === 'object' &&
		'message' in error &&
		String((error as { message?: unknown }).message).includes('timeout')
	) {
		return t(i18nPrefix + 'error.timeout', undefined, { ns: 'common' });
	}

	const resData =
		error &&
		typeof error === 'object' &&
		'response' in error &&
		error.response &&
		typeof error.response === 'object' &&
		'data' in error.response
			? (error.response.data as HttpResponse)
			: undefined;
	const directReason =
		error && typeof error === 'object' && 'reason' in error
			? (error as { reason?: string }).reason
			: undefined;
	const reasonValue = resData?.reason ?? directReason;

	if (reasonValue) {
		const { reason } = { reason: reasonValue };
		if (isLoginRequest(error)) {
			const loginReasonKeys: Record<string, string> = {
				INVALID_PASSWORD: 'credentialMismatch',
				USER_NOT_FOUND: 'credentialMismatch',
				INVALID_TENANT: 'credentialMismatch',
				CAPTCHA_INVALID: 'captchaInvalid',
				CAPTCHA_REQUIRED: 'captchaRequiredReason',
			};
			const loginKey = loginReasonKeys[reason];
			if (loginKey) {
				return t(loginKey, undefined, { ns: 'login' });
			}
		}

		const reasonKey = `reason.${reason}`;
		if (exists(reasonKey, { ns: 'errors' })) {
			return t(reasonKey, undefined, { ns: 'errors' });
		}
		const key = i18nPrefix + reasonKey;
		if (exists(key, { ns: 'common' })) {
			return t(key, undefined, { ns: 'common' });
		}
	}

	return t(i18nPrefix + 'error.unknownError', undefined, { ns: 'common' });
}

import { RequestClient } from '@go-wind/admin-core';
import { auth, refreshAccessToken } from './auth.svelte';
import { getErrorMsg } from './errors';
import { getLocale } from './i18n.svelte';
import { tenantState } from './tenant.svelte';
import { env } from './env';

export function initRequestClient(): void {
	RequestClient.init(env.apiBaseUrl, {
		getToken: () => auth.accessToken,
		getLocale: () => getLocale(),
		refreshToken: () => refreshAccessToken(),
		onReAuthenticate: async () => {
			// 会话失效：清理本地登录态（路由守卫会重定向到登录页）
			auth.accessToken = null;
			auth.userInfo = null;
			auth.roles = [];
			auth.permissions = [];
			auth.hiddenFields = [];
		},
		onError: (message) => console.error('[RequestClient]', message),
		getErrorMsg,
	});

	// 平台管理员代租户：头部选择生效租户后，所有管理请求携带 X-Tenant-Id
	RequestClient.getInstance().addRequestInterceptor({
		fulfilled: (config) => {
			if (tenantState.tenantId) {
				config.headers['X-Tenant-Id'] = tenantState.tenantId;
			}
			return config as never;
		},
	});
}

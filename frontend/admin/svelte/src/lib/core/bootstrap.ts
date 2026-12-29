import { browser } from '$app/env';
import { getLocale, setLocale } from './i18n.svelte';
import { initPreferences, preferences } from './preferences.svelte';
import { initTenant } from './tenant.svelte';
import { initRequestClient } from './request';
import { initAuthRestore } from './auth.svelte';
import { initLock } from '#lib/stores/lock.svelte.js';
import { restoreTabs } from '#lib/stores/tabs.svelte.js';

let started = false;

export async function bootstrap(): Promise<void> {
	if (started || !browser) return;
	started = true;

	initPreferences();
	setLocale(preferences.locale || getLocale());
	restoreTabs();
	initTenant();
	initLock();
	initRequestClient();

	window.addEventListener('unhandledrejection', (event) => {
		console.error('[GlobalError] unhandled rejection:', event.reason);
	});
	window.addEventListener('error', (event) => {
		// 浏览器 ResizeObserver 超时提醒属良性循环告警，降级 warning 保留原始信息
		if (String(event.message ?? '').startsWith('ResizeObserver loop')) {
			console.warn('[GlobalError] ResizeObserver warning:', event.message);
			return;
		}
		console.error('[GlobalError] uncaught error:', event.error ?? event.message);
	});

	await initAuthRestore();
}

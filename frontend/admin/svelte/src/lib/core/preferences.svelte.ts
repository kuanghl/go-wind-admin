import { browser } from '$app/env';
import { StorageManager } from '@go-wind/admin-core';
import { env } from './env';
import { clearCachedPages } from '#lib/stores/keepalive.svelte.js';

export type ThemeMode = 'light' | 'dark' | 'auto';
export type AccessMode = 'frontend' | 'backend';
export type LocaleCode = 'zh-CN' | 'en-US';

interface Preferences {
	themeMode: ThemeMode;
	locale: LocaleCode;
	accessMode: AccessMode;
	sidebarCollapsed: boolean;
	pageTransition: boolean;
}

const PREF_KEY = 'svelte:preferences';
const LEGACY_KEY = `${env.namespace}:svelte:preferences`;

let storage: StorageManager | null = null;

function getStorage(): StorageManager | null {
	if (!browser) return null;
	storage ??= new StorageManager({ prefix: env.namespace, storageType: 'localStorage' });
	return storage;
}

const defaults: Preferences = {
	themeMode: 'light',
	locale: 'zh-CN',
	accessMode: 'frontend',
	sidebarCollapsed: false,
	pageTransition: true,
};

export const preferences = $state<Preferences>({ ...defaults });

let mediaQuery: MediaQueryList | null = null;
let mediaListener: ((event: MediaQueryListEvent) => void) | null = null;

function persist(): void {
	const manager = getStorage();
	if (!manager) return;
	try {
		manager.setItem(PREF_KEY, { ...preferences });
	} catch (error) {
		console.warn('[preferences] persist failed:', error);
	}
}

export function applyTheme(): void {
	if (!browser) return;
	const prefersDark =
		mediaQuery?.matches ?? window.matchMedia('(prefers-color-scheme: dark)').matches;
	const dark = preferences.themeMode === 'dark' || (preferences.themeMode === 'auto' && prefersDark);
	const root = document.documentElement;
	root.classList.toggle('dark', dark);
	root.dataset.theme = dark ? 'dark' : 'light';
	root.style.colorScheme = dark ? 'dark' : 'light';
}

export function setThemeMode(mode: ThemeMode): void {
	preferences.themeMode = mode;
	applyTheme();
	persist();
}

export function setAccessMode(mode: AccessMode): void {
	preferences.accessMode = mode;
	clearCachedPages();
	persist();
}

export function setLocalePreference(locale: LocaleCode): void {
	preferences.locale = locale;
	persist();
}

export function setSidebarCollapsed(collapsed: boolean): void {
	preferences.sidebarCollapsed = collapsed;
	persist();
}

export function setPageTransition(enabled: boolean): void {
	preferences.pageTransition = enabled;
	persist();
}

export function initPreferences(initialLocale?: string): void {
	if (!browser) return;
	try {
		let stored: Partial<Preferences> | null = null;
		try {
			stored = getStorage()?.getItem<Partial<Preferences>>(PREF_KEY) ?? null;
		} catch (error) {
			console.warn('[preferences] StorageManager load failed:', error);
		}
		if (!stored) {
			try {
				const raw = localStorage.getItem(LEGACY_KEY);
				if (raw) stored = JSON.parse(raw) as Partial<Preferences>;
			} catch (error) {
				console.warn('[preferences] legacy load failed:', error);
			}
		}
		if (stored) {
			if (stored.themeMode === 'light' || stored.themeMode === 'dark' || stored.themeMode === 'auto') {
				preferences.themeMode = stored.themeMode;
			}
			if (stored.locale === 'zh-CN' || stored.locale === 'en-US') {
				preferences.locale = stored.locale;
			}
			if (stored.accessMode === 'frontend' || stored.accessMode === 'backend') {
				preferences.accessMode = stored.accessMode;
			}
			if (typeof stored.sidebarCollapsed === 'boolean') {
				preferences.sidebarCollapsed = stored.sidebarCollapsed;
			}
			if (typeof stored.pageTransition === 'boolean') {
				preferences.pageTransition = stored.pageTransition;
			}
		}
	} catch (error) {
		console.warn('[preferences] load failed, using defaults:', error);
	}

	if (initialLocale === 'zh-CN' || initialLocale === 'en-US') {
		preferences.locale = initialLocale;
	}

	mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
	mediaListener = () => applyTheme();
	mediaQuery.addEventListener('change', mediaListener);
	applyTheme();
}

export function destroyPreferences(): void {
	if (mediaQuery && mediaListener) {
		mediaQuery.removeEventListener('change', mediaListener);
	}
	mediaQuery = null;
	mediaListener = null;
}

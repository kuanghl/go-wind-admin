import { browser } from '$app/env';
import { StorageManager } from '@go-wind/admin-core';
import { env } from './env';
import { clearCachedPages } from '#lib/stores/keepalive.svelte.js';
import { runThemeTransition, type ThemeTransitionOrigin } from './view-transition';

export type ThemeMode = 'light' | 'dark' | 'auto';
export type AccessMode = 'frontend' | 'backend';
export type LocaleCode = 'zh-CN' | 'en-US';
export type ContentCompact = 'wide' | 'compact';
export type LayoutMode =
	| 'sidebar-nav'
	| 'sidebar-mixed-nav'
	| 'header-nav'
	| 'mixed-nav'
	| 'full-content';
export type MenuStyleType = 'rounded' | 'plain';
export type BreadcrumbStyleType = 'normal' | 'background';
export type TabbarStyleType = 'chrome' | 'card' | 'brisk' | 'plain';
export type PreferencesPosition = 'auto' | 'fixed' | 'hidden';
export type PageTransitionName = 'fade' | 'fade-down' | 'fade-slide' | 'fade-up';

export const LAYOUT_MODES: readonly LayoutMode[] = [
	'sidebar-nav',
	'sidebar-mixed-nav',
	'header-nav',
	'mixed-nav',
	'full-content',
];

export const MENU_STYLES: readonly MenuStyleType[] = ['rounded', 'plain'];
export const BREADCRUMB_STYLES: readonly BreadcrumbStyleType[] = ['normal', 'background'];
export const TABBAR_STYLES: readonly TabbarStyleType[] = ['chrome', 'card', 'brisk', 'plain'];
export const PREFERENCES_POSITIONS: readonly PreferencesPosition[] = ['auto', 'fixed', 'hidden'];
export const PAGE_TRANSITION_NAMES: readonly PageTransitionName[] = [
	'fade',
	'fade-down',
	'fade-slide',
	'fade-up',
];

export const SIDEBAR_MIN_WIDTH = 180;
export const SIDEBAR_MAX_WIDTH = 320;
export const SIDEBAR_WIDTH_STEP = 8;
export const SIDEBAR_WIDTH_PRESETS = [208, 224, 256] as const;

export type AccentColor =
	| 'default'
	| 'violet'
	| 'pink'
	| 'yellow'
	| 'sky-blue'
	| 'green'
	| 'orange'
	| 'rose';

export interface AccentPreset {
	value: AccentColor;
	/** HSL 三元组（不带 hsl()），对应 --primary */
	primary: string;
	/** 色块展示用 CSS 颜色 */
	color: string;
}

export const ACCENT_PRESETS: AccentPreset[] = [
	{ value: 'default', primary: '212 100% 45%', color: 'hsl(212 100% 45%)' },
	{ value: 'violet', primary: '245 82% 67%', color: 'hsl(245 82% 67%)' },
	{ value: 'pink', primary: '347 77% 60%', color: 'hsl(347 77% 60%)' },
	{ value: 'yellow', primary: '42 84% 61%', color: 'hsl(42 84% 61%)' },
	{ value: 'sky-blue', primary: '231 98% 65%', color: 'hsl(231 98% 65%)' },
	{ value: 'green', primary: '161 90% 43%', color: 'hsl(161 90% 43%)' },
	{ value: 'orange', primary: '18 89% 40%', color: 'hsl(18 89% 40%)' },
	{ value: 'rose', primary: '0 75% 42%', color: 'hsl(0 75% 42%)' },
];

export const RADIUS_PRESETS = ['0.25', '0.5', '0.75', '1'] as const;
export type RadiusPreset = (typeof RADIUS_PRESETS)[number];

interface Preferences {
	themeMode: ThemeMode;
	accentColor: AccentColor;
	radius: RadiusPreset;
	locale: LocaleCode;
	accessMode: AccessMode;
	layout: LayoutMode;
	sidebarEnable: boolean;
	sidebarCollapsed: boolean;
	sidebarExpandOnHover: boolean;
	sidebarWidth: number;
	contentCompact: ContentCompact;
	headerEnable: boolean;
	menuStyle: MenuStyleType;
	menuSplit: boolean;
	menuAccordion: boolean;
	breadcrumbEnable: boolean;
	breadcrumbHideOnlyOne: boolean;
	breadcrumbShowIcon: boolean;
	breadcrumbShowHome: boolean;
	breadcrumbStyle: BreadcrumbStyleType;
	showTabs: boolean;
	tabbarPersist: boolean;
	tabbarDraggable: boolean;
	tabbarShowIcon: boolean;
	tabbarShowMore: boolean;
	tabbarShowMaximize: boolean;
	tabbarStyle: TabbarStyleType;
	widgetGlobalSearch: boolean;
	widgetThemeToggle: boolean;
	widgetLanguageToggle: boolean;
	widgetFullscreen: boolean;
	widgetNotification: boolean;
	widgetLockScreen: boolean;
	widgetSidebarToggle: boolean;
	widgetRefresh: boolean;
	preferencesPosition: PreferencesPosition;
	footerEnable: boolean;
	footerFixed: boolean;
	copyrightEnable: boolean;
	copyrightCompanyName: string;
	copyrightCompanySiteLink: string;
	copyrightDate: string;
	copyrightIcp: string;
	copyrightIcpLink: string;
	pageTransition: boolean;
	pageTransitionName: PageTransitionName;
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
	accentColor: 'default',
	radius: '0.5',
	locale: 'zh-CN',
	accessMode: 'frontend',
	layout: 'sidebar-nav',
	sidebarEnable: true,
	sidebarCollapsed: false,
	sidebarExpandOnHover: false,
	sidebarWidth: 224,
	contentCompact: 'wide',
	headerEnable: true,
	menuStyle: 'rounded',
	menuSplit: true,
	menuAccordion: true,
	breadcrumbEnable: true,
	breadcrumbHideOnlyOne: false,
	breadcrumbShowIcon: true,
	breadcrumbShowHome: true,
	breadcrumbStyle: 'normal',
	showTabs: true,
	tabbarPersist: true,
	tabbarDraggable: true,
	tabbarShowIcon: true,
	tabbarShowMore: true,
	tabbarShowMaximize: true,
	tabbarStyle: 'chrome',
	widgetGlobalSearch: true,
	widgetThemeToggle: true,
	widgetLanguageToggle: true,
	widgetFullscreen: true,
	widgetNotification: true,
	widgetLockScreen: true,
	widgetSidebarToggle: true,
	widgetRefresh: true,
	preferencesPosition: 'auto',
	footerEnable: false,
	footerFixed: false,
	copyrightEnable: true,
	copyrightCompanyName: 'GoWind',
	copyrightCompanySiteLink: 'https://www.gowind.cloud',
	copyrightDate: '2026',
	copyrightIcp: '',
	copyrightIcpLink: '',
	pageTransition: true,
	pageTransitionName: 'fade-slide',
};

export const preferences = $state<Preferences>({ ...defaults });

let mediaQuery: MediaQueryList | null = null;
let mediaListener: ((event: MediaQueryListEvent) => void) | null = null;

const BOOLEAN_KEYS = [
	'sidebarEnable',
	'sidebarCollapsed',
	'sidebarExpandOnHover',
	'menuSplit',
	'menuAccordion',
	'breadcrumbEnable',
	'breadcrumbHideOnlyOne',
	'breadcrumbShowIcon',
	'breadcrumbShowHome',
	'tabbarPersist',
	'tabbarDraggable',
	'tabbarShowIcon',
	'tabbarShowMore',
	'tabbarShowMaximize',
	'widgetGlobalSearch',
	'widgetThemeToggle',
	'widgetLanguageToggle',
	'widgetFullscreen',
	'widgetNotification',
	'widgetLockScreen',
	'widgetSidebarToggle',
	'widgetRefresh',
	'footerEnable',
	'footerFixed',
	'copyrightEnable',
] as const;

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

export function applyAccent(): void {
	if (!browser) return;
	const preset = ACCENT_PRESETS.find((item) => item.value === preferences.accentColor) ?? ACCENT_PRESETS[0];
	const root = document.documentElement;
	root.style.setProperty('--primary', preset.primary);
	root.style.setProperty('--ring', preset.primary);
	root.style.setProperty('--sidebar-primary', preset.primary);
	root.style.setProperty('--sidebar-ring', preset.primary);
	root.style.setProperty('--accent-foreground', preset.primary);
	root.style.setProperty('--radius', `${preferences.radius}rem`);
}

export function applyLayout(): void {
	if (!browser) return;
	document.documentElement.style.setProperty(
		'--layout-sidebar-width',
		`${preferences.sidebarWidth}px`,
	);
}

function clampSidebarWidth(width: number): number {
	const value = Math.round(width);
	if (!Number.isFinite(value)) return defaults.sidebarWidth;
	return Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, value));
}

export function updatePreferences(patch: Partial<Preferences>): void {
	const next: Partial<Preferences> = { ...patch };
	if (next.sidebarWidth !== undefined) {
		next.sidebarWidth = clampSidebarWidth(next.sidebarWidth);
	}
	const previousAccessMode = preferences.accessMode;
	Object.assign(preferences, next);
	if (next.accessMode !== undefined && next.accessMode !== previousAccessMode) {
		clearCachedPages();
	}
	if (next.themeMode !== undefined) applyTheme();
	if (next.accentColor !== undefined || next.radius !== undefined) applyAccent();
	if (next.sidebarWidth !== undefined) applyLayout();
	persist();
}

export function setThemeMode(mode: ThemeMode, origin?: ThemeTransitionOrigin): void {
	if (mode === preferences.themeMode) return;
	if (mode === 'auto') {
		updatePreferences({ themeMode: mode });
		return;
	}
	runThemeTransition(() => updatePreferences({ themeMode: mode }), origin);
}

export function setAccentColor(value: AccentColor): void {
	updatePreferences({ accentColor: value });
}

export function setRadius(value: RadiusPreset): void {
	updatePreferences({ radius: value });
}

export function setAccessMode(mode: AccessMode): void {
	updatePreferences({ accessMode: mode });
}

export function setLocalePreference(locale: LocaleCode): void {
	updatePreferences({ locale });
}

export function setLayout(mode: LayoutMode): void {
	updatePreferences({ layout: mode });
}

export function setSidebarCollapsed(collapsed: boolean): void {
	updatePreferences({ sidebarCollapsed: collapsed });
}

export function setSidebarWidth(width: number): void {
	updatePreferences({ sidebarWidth: width });
}

export function setContentCompact(compact: ContentCompact): void {
	updatePreferences({ contentCompact: compact });
}

export function setShowTabs(show: boolean): void {
	updatePreferences({ showTabs: show });
}

export function setPageTransition(enabled: boolean): void {
	updatePreferences({ pageTransition: enabled });
}

export function setPageTransitionName(name: PageTransitionName): void {
	updatePreferences({ pageTransitionName: name });
}

export function resetPreferences(): void {
	const previousAccessMode = preferences.accessMode;
	Object.assign(preferences, defaults);
	if (previousAccessMode !== preferences.accessMode) clearCachedPages();
	applyTheme();
	applyAccent();
	applyLayout();
	persist();
}

function applyStoredPreferences(stored: Partial<Preferences>): void {
	if (stored.themeMode === 'light' || stored.themeMode === 'dark' || stored.themeMode === 'auto') {
		preferences.themeMode = stored.themeMode;
	}
	if (ACCENT_PRESETS.some((item) => item.value === stored.accentColor)) {
		preferences.accentColor = stored.accentColor as AccentColor;
	}
	if (RADIUS_PRESETS.includes(stored.radius as RadiusPreset)) {
		preferences.radius = stored.radius as RadiusPreset;
	}
	if (stored.locale === 'zh-CN' || stored.locale === 'en-US') {
		preferences.locale = stored.locale;
	}
	if (stored.accessMode === 'frontend' || stored.accessMode === 'backend') {
		preferences.accessMode = stored.accessMode;
	}
	if (LAYOUT_MODES.includes(stored.layout as LayoutMode)) {
		preferences.layout = stored.layout as LayoutMode;
	}
	if (MENU_STYLES.includes(stored.menuStyle as MenuStyleType)) {
		preferences.menuStyle = stored.menuStyle as MenuStyleType;
	}
	if (BREADCRUMB_STYLES.includes(stored.breadcrumbStyle as BreadcrumbStyleType)) {
		preferences.breadcrumbStyle = stored.breadcrumbStyle as BreadcrumbStyleType;
	}
	if (TABBAR_STYLES.includes(stored.tabbarStyle as TabbarStyleType)) {
		preferences.tabbarStyle = stored.tabbarStyle as TabbarStyleType;
	}
	if (PREFERENCES_POSITIONS.includes(stored.preferencesPosition as PreferencesPosition)) {
		preferences.preferencesPosition = stored.preferencesPosition as PreferencesPosition;
	}
	if (PAGE_TRANSITION_NAMES.includes(stored.pageTransitionName as PageTransitionName)) {
		preferences.pageTransitionName = stored.pageTransitionName as PageTransitionName;
	}
	if (
		typeof stored.sidebarWidth === 'number' &&
		stored.sidebarWidth >= SIDEBAR_MIN_WIDTH &&
		stored.sidebarWidth <= SIDEBAR_MAX_WIDTH
	) {
		preferences.sidebarWidth = stored.sidebarWidth;
	}
	if (stored.contentCompact === 'wide' || stored.contentCompact === 'compact') {
		preferences.contentCompact = stored.contentCompact;
	}
	if (typeof stored.headerEnable === 'boolean') {
		preferences.headerEnable = stored.headerEnable;
	}
	if (typeof stored.showTabs === 'boolean') {
		preferences.showTabs = stored.showTabs;
	}
	if (typeof stored.pageTransition === 'boolean') {
		preferences.pageTransition = stored.pageTransition;
	}
	for (const key of BOOLEAN_KEYS) {
		const value = stored[key];
		if (typeof value === 'boolean') {
			(preferences as unknown as Record<string, unknown>)[key] = value;
		}
	}
	const textKeys = [
		'copyrightCompanyName',
		'copyrightCompanySiteLink',
		'copyrightDate',
		'copyrightIcp',
		'copyrightIcpLink',
	] as const;
	for (const key of textKeys) {
		const value = stored[key];
		if (typeof value === 'string') {
			preferences[key] = value;
		}
	}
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
			applyStoredPreferences(stored);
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
	applyAccent();
	applyLayout();
}

export function destroyPreferences(): void {
	if (mediaQuery && mediaListener) {
		mediaQuery.removeEventListener('change', mediaListener);
	}
	mediaQuery = null;
	mediaListener = null;
}

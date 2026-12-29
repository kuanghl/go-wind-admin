import { browser } from '$app/env';
import { StorageManager } from '@go-wind/admin-core';
import { env } from '#lib/core/env.js';
import { preferences } from '#lib/core/preferences.svelte.js';

export interface TabItem {
	path: string;
	title?: string;
	icon?: string;
	affix?: boolean;
	pinned?: boolean;
}

export const tabState = $state<{ tabs: TabItem[]; active: string }>({
	tabs: [],
	active: '',
});

const TABS_KEY = 'svelte:tabs';
let storage: StorageManager | null = null;

function getStorage(): StorageManager | null {
	if (!browser) return null;
	storage ??= new StorageManager({ prefix: env.namespace, storageType: 'localStorage' });
	return storage;
}

function persistTabs(): void {
	if (!browser || !preferences.tabbarPersist) return;
	const manager = getStorage();
	if (!manager) return;
	try {
		manager.setItem(
			TABS_KEY,
			tabState.tabs.map((tab) => ({
				path: tab.path,
				title: tab.title,
				icon: tab.icon,
				affix: tab.affix,
				pinned: tab.pinned,
			})),
		);
	} catch (error) {
		console.warn('[tabs] persist failed:', error);
	}
}

export function restoreTabs(): void {
	if (!browser || !preferences.tabbarPersist) return;
	const manager = getStorage();
	if (!manager) return;
	let stored: unknown = null;
	try {
		stored = manager.getItem<unknown>(TABS_KEY);
	} catch (error) {
		console.warn('[tabs] restore failed:', error);
		return;
	}
	if (!Array.isArray(stored)) return;
	const restored: TabItem[] = [];
	for (const raw of stored) {
		if (!raw || typeof raw !== 'object') continue;
		const item = raw as Record<string, unknown>;
		if (typeof item.path !== 'string' || !item.path) continue;
		restored.push({
			path: item.path,
			title: typeof item.title === 'string' ? item.title : undefined,
			icon: typeof item.icon === 'string' ? item.icon : undefined,
			affix: item.affix === true,
			pinned: item.pinned === true,
		});
	}
	for (const tab of tabState.tabs) {
		if (!restored.some((entry) => entry.path === tab.path)) restored.push(tab);
	}
	tabState.tabs = restored;
}

export function clearPersistedTabs(): void {
	const manager = getStorage();
	if (!manager) return;
	try {
		manager.removeItem(TABS_KEY);
	} catch (error) {
		console.warn('[tabs] clear storage failed:', error);
	}
}

export function ensureTab(flat: {
	fullPath: string;
	meta?: { title?: string; icon?: string; hideInTab?: boolean; affixTab?: boolean };
}): void {
	if (flat.meta?.hideInTab) {
		tabState.active = flat.fullPath;
		return;
	}
	const existing = tabState.tabs.find((tab) => tab.path === flat.fullPath);
	if (!existing) {
		tabState.tabs.push({
			path: flat.fullPath,
			title: flat.meta?.title,
			icon: flat.meta?.icon,
			affix: !!flat.meta?.affixTab,
			pinned: false,
		});
		persistTabs();
	} else {
		let changed = false;
		if (!existing.title && flat.meta?.title) {
			existing.title = flat.meta.title;
			changed = true;
		}
		if (!existing.icon && flat.meta?.icon) {
			existing.icon = flat.meta.icon;
			changed = true;
		}
		if (flat.meta?.affixTab && !existing.affix) {
			existing.affix = true;
			changed = true;
		}
		if (changed) persistTabs();
	}
	tabState.active = flat.fullPath;
}

export function closeTab(path: string): string | null {
	const index = tabState.tabs.findIndex((tab) => tab.path === path);
	if (index < 0) return null;
	const tab = tabState.tabs[index];
	if (tab?.affix) return null;
	tabState.tabs.splice(index, 1);
	persistTabs();
	if (tabState.active !== path) return null;
	const next = tabState.tabs[index] ?? tabState.tabs[index - 1];
	return next?.path ?? null;
}

export function closeLeftTabs(path: string): void {
	const index = tabState.tabs.findIndex((tab) => tab.path === path);
	if (index < 0) return;
	tabState.tabs = tabState.tabs.filter(
		(tab, tabIndex) => tabIndex >= index || tab.affix || tab.pinned,
	);
	if (!tabState.tabs.some((tab) => tab.path === tabState.active)) {
		tabState.active = path;
	}
	persistTabs();
}

export function closeRightTabs(path: string): void {
	const index = tabState.tabs.findIndex((tab) => tab.path === path);
	if (index < 0) return;
	tabState.tabs = tabState.tabs.filter(
		(tab, tabIndex) => tabIndex <= index || tab.affix || tab.pinned,
	);
	if (!tabState.tabs.some((tab) => tab.path === tabState.active)) {
		tabState.active = path;
	}
	persistTabs();
}

export function closeOtherTabs(keepPath: string): void {
	if (!tabState.tabs.some((tab) => tab.path === keepPath)) return;
	tabState.tabs = tabState.tabs.filter(
		(tab) => tab.affix || tab.pinned || tab.path === keepPath,
	);
	tabState.active = keepPath;
	persistTabs();
}

export function closeAllTabs(): string | null {
	tabState.tabs = tabState.tabs.filter((tab) => tab.affix || tab.pinned);
	persistTabs();
	if (tabState.tabs.some((tab) => tab.path === tabState.active)) return null;
	const next = tabState.tabs[0]?.path ?? null;
	if (next) tabState.active = next;
	return next;
}

export function togglePinTab(path: string): void {
	const tab = tabState.tabs.find((entry) => entry.path === path);
	if (!tab) return;
	tab.pinned = !tab.pinned;
	persistTabs();
}

export function reorderTabs(fromIndex: number, toIndex: number): void {
	if (
		fromIndex === toIndex ||
		fromIndex < 0 ||
		toIndex < 0 ||
		fromIndex >= tabState.tabs.length ||
		toIndex >= tabState.tabs.length
	) {
		return;
	}
	const next = [...tabState.tabs];
	const [removed] = next.splice(fromIndex, 1);
	if (!removed) return;
	next.splice(toIndex, 0, removed);
	tabState.tabs = next;
	persistTabs();
}

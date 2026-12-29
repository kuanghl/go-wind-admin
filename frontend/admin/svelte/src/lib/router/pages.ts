import type { Component } from 'svelte';

export type PageLoader = () => Promise<{ default: Component }>;

const pageModules = import.meta.glob('/src/lib/pages/app/**/index.svelte') as Record<
	string,
	PageLoader
>;

/** 归一化页面 key：兼容静态路由 component 串与后端菜单 component 串（app/<p>/index.vue） */
export function normalizePageKey(raw: string): string {
	let key = raw.trim();
	key = key.replace(/^\/?src\/lib\/pages\//, '');
	key = key.replace(/^\/+/, '');
	if (key.startsWith('app/')) key = key.slice(4);
	key = key.replace(/\.(svelte|vue|tsx|ts|jsx|js)$/, '');
	key = key.replace(/\/index$/, '');
	key = key.replaceAll('_', '-');
	return key;
}

const pageMap = new Map<string, PageLoader>();
for (const [path, loader] of Object.entries(pageModules)) {
	pageMap.set(normalizePageKey(path), loader);
}

export function getPageLoader(key?: string): PageLoader | undefined {
	if (!key) return undefined;
	return pageMap.get(normalizePageKey(key));
}

export function hasPage(key?: string): boolean {
	return getPageLoader(key) !== undefined;
}

import type { PageLoader } from '#lib/router/pages.js';

export interface KeepAliveEntry {
	path: string;
	loader: PageLoader;
}

const MAX_CACHED_PAGES = 8;

export const keepAliveState = $state<{ entries: KeepAliveEntry[] }>({ entries: [] });

export function ensureCachedPage(path: string, loader: PageLoader): void {
	if (keepAliveState.entries.some((entry) => entry.path === path)) return;
	keepAliveState.entries.push({ path, loader });
	if (keepAliveState.entries.length > MAX_CACHED_PAGES) {
		keepAliveState.entries.shift();
	}
}

export function dropCachedPage(path: string): void {
	keepAliveState.entries = keepAliveState.entries.filter((entry) => entry.path !== path);
}

export function clearCachedPages(): void {
	keepAliveState.entries = [];
}

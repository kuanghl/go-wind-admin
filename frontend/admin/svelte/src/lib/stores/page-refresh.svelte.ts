import { dropCachedPage } from '#lib/stores/keepalive.svelte.js';

export const pageRefreshState = $state<{ version: number }>({ version: 0 });

export function refreshPage(path?: string): void {
	if (path) dropCachedPage(path);
	pageRefreshState.version += 1;
}

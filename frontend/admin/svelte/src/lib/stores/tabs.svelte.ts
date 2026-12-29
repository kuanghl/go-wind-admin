export interface TabItem {
	path: string;
	title?: string;
	affix?: boolean;
}

export const tabState = $state<{ tabs: TabItem[]; active: string }>({
	tabs: [],
	active: '',
});

export function ensureTab(flat: { fullPath: string; meta?: { title?: string; hideInTab?: boolean; affixTab?: boolean } }): void {
	if (flat.meta?.hideInTab) {
		tabState.active = flat.fullPath;
		return;
	}
	if (!tabState.tabs.some((tab) => tab.path === flat.fullPath)) {
		tabState.tabs.push({
			path: flat.fullPath,
			title: flat.meta?.title,
			affix: !!flat.meta?.affixTab,
		});
	}
	tabState.active = flat.fullPath;
}

export function closeTab(path: string): string | null {
	const index = tabState.tabs.findIndex((tab) => tab.path === path);
	if (index < 0) return null;
	const tab = tabState.tabs[index];
	if (tab?.affix) return null;
	tabState.tabs.splice(index, 1);
	if (tabState.active !== path) return null;
	const next = tabState.tabs[index] ?? tabState.tabs[index - 1];
	return next?.path ?? null;
}

export function closeOtherTabs(keepPath: string): void {
	tabState.tabs = tabState.tabs.filter((tab) => tab.affix || tab.path === keepPath);
}

export function closeAllTabs(): string | null {
	tabState.tabs = tabState.tabs.filter((tab) => tab.affix);
	if (tabState.tabs.some((tab) => tab.path === tabState.active)) return null;
	return tabState.tabs[0]?.path ?? null;
}

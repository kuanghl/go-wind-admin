import type { VueIslandModule } from './VueIsland.svelte';
import { getLocale } from '#lib/core/i18n.svelte.js';
import { preferences } from '#lib/core/preferences.svelte.js';
import { biResolvers } from '#lib/utils/bi-resolvers.js';

function biLocale(): 'zh-CN' | 'en-US' {
	return getLocale() === 'en-US' ? 'en-US' : 'zh-CN';
}

export async function loadBiDashboard(): Promise<VueIslandModule> {
	const mod = await import('@go-wind/bi-vue');
	await import('@go-wind/bi-vue/style.css');
	return {
		component: mod.BiDashboard,
		setup: () => {
			mod.provideBiEnv({
				locale: biLocale(),
				themeMode: () => preferences.themeMode,
				resolvers: biResolvers,
			});
			mod.setBiLocale(biLocale());
		},
	};
}

export async function loadBiDesigner(): Promise<VueIslandModule> {
	const mod = await import('@go-wind/bi-vue');
	await import('@go-wind/bi-vue/style.css');
	return {
		component: mod.BiDesigner,
		setup: () => {
			mod.provideBiEnv({
				locale: biLocale(),
				themeMode: () => preferences.themeMode,
				resolvers: biResolvers,
			});
			mod.setBiLocale(biLocale());
		},
	};
}

export async function loadFlowDesigner(): Promise<VueIslandModule> {
	const mod = await import('@go-wind/flow-designer-vue');
	await import('@go-wind/flow-designer-vue/style.css');
	return { component: mod.FlowDesigner };
}

export async function loadPrintDesigner(): Promise<VueIslandModule> {
	const mod = await import('@go-wind/print-canvas');
	await import('@go-wind/print-canvas/style.css');
	return { component: mod.PrintDesigner };
}

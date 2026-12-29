import { apiClient } from '#api/client.js';

export interface DictOption {
	value: string;
	label: string;
	numericValue?: number;
}

const state = $state<{
	options: Record<string, DictOption[]>;
	loading: Record<string, boolean>;
	preloaded: boolean;
}>({
	options: {},
	loading: {},
	preloaded: false,
});

function toOptions(
	items: Array<{
		entryValue?: string;
		isEnabled?: boolean;
		sortOrder?: number;
		numericValue?: number;
		currentI18n?: { entryLabel?: string };
	}>,
): DictOption[] {
	return items
		.filter((entry) => entry.isEnabled !== false)
		.slice()
		.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
		.map((entry) => ({
			value: entry.entryValue ?? '',
			label: entry.currentI18n?.entryLabel || entry.entryValue || '',
			numericValue: entry.numericValue,
		}));
}

export async function loadDictType(typeCode: string): Promise<void> {
	if (!typeCode || state.options[typeCode] || state.loading[typeCode]) return;
	state.loading[typeCode] = true;
	try {
		const resp = await apiClient.dictEntryService.ListByTypeCode({ typeCode } as never);
		state.options[typeCode] = toOptions((resp.items ?? []) as never);
	} catch (error) {
		// 字典为非关键路径：失败保留空列表并记录原始错误
		console.warn(`[dict] load "${typeCode}" failed:`, error);
		state.options[typeCode] = [];
	} finally {
		state.loading[typeCode] = false;
	}
}

export async function preloadDictionaries(): Promise<void> {
	if (state.preloaded) return;
	state.preloaded = true;
	try {
		const resp = await apiClient.dictTypeService.List({ page: 1, pageSize: 200 } as never);
		const types = (resp.items ?? []) as Array<{ typeCode?: string }>;
		await Promise.all(
			types
				.map((type) => type.typeCode)
				.filter((code): code is string => !!code)
				.map((code) => loadDictType(code)),
		);
	} catch (error) {
		console.warn('[dict] preload failed:', error);
	}
}

export function getDictOptions(typeCode: string): DictOption[] {
	return state.options[typeCode] ?? [];
}

export function isDictLoading(typeCode: string): boolean {
	return !!state.loading[typeCode];
}

export function clearDictionaries(): void {
	state.options = {};
	state.loading = {};
	state.preloaded = false;
}

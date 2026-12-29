export interface QueryResult<T> {
	readonly data: T | null;
	readonly loading: boolean;
	readonly error: unknown;
	refresh: () => Promise<T | null>;
}

const cache = new Map<string, unknown>();

export function invalidate(key: string): void {
	cache.delete(key);
}

export function invalidateByPrefix(prefix: string): void {
	for (const key of [...cache.keys()]) {
		if (key.startsWith(prefix)) cache.delete(key);
	}
}

/**
 * 轻量 runes 查询封装（不引入 @tanstack/svelte-query）：
 * 组件初始化时调用；refresh 负责加载并写入状态，失败记录原始错误。
 */
export function createQuery<T>(
	fetcher: () => Promise<T>,
	options?: { key?: string; initial?: T | null },
): QueryResult<T> {
	const state = $state<{ data: T | null; loading: boolean; error: unknown }>({
		data: options?.initial ?? null,
		loading: false,
		error: null,
	});

	if (options?.key && cache.has(options.key)) {
		state.data = cache.get(options.key) as T;
	}

	async function refresh(): Promise<T | null> {
		state.loading = true;
		state.error = null;
		try {
			const data = await fetcher();
			state.data = data;
			if (options?.key) cache.set(options.key, data);
			return data;
		} catch (error) {
			state.error = error;
			console.error('[query] fetch failed:', error);
			return null;
		} finally {
			state.loading = false;
		}
	}

	return {
		get data() {
			return state.data;
		},
		get loading() {
			return state.loading;
		},
		get error() {
			return state.error;
		},
		refresh,
	};
}

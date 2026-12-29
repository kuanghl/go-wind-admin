import { t } from './i18n.svelte.js';

/** 通用字段标签（`_core/fields.json` 命名空间 fields） */
export function tf(key: string): string {
	return t(key, undefined, { ns: 'fields' });
}

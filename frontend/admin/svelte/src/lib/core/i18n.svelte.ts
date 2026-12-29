import { browser } from '$app/env';

type LocaleTree = Record<string, unknown>;

const coreFiles = import.meta.glob('../locales/*/_core/*.json', {
	eager: true,
	import: 'default',
}) as Record<string, LocaleTree>;
const routeFiles = import.meta.glob('../locales/*/_core/routes/*.json', {
	eager: true,
	import: 'default',
}) as Record<string, LocaleTree>;
const pageFiles = import.meta.glob('../locales/*/_modules/*.json', {
	eager: true,
	import: 'default',
}) as Record<string, LocaleTree>;

function buildMessages(): Record<string, LocaleTree> {
	const out: Record<string, LocaleTree> = {};

	const ensure = (lang: string): LocaleTree => (out[lang] ??= {});

	for (const [path, data] of Object.entries(coreFiles)) {
		const match = /\/locales\/([^/]+)\/_core\/(.+)\.json$/.exec(path);
		if (!match) continue;
		const [, lang, name] = match;
		ensure(lang)[name] = data;
	}

	for (const [path, data] of Object.entries(routeFiles)) {
		const match = /\/locales\/([^/]+)\/_core\/routes\/(.+)\.json$/.exec(path);
		if (!match) continue;
		const [, lang, name] = match;
		const tree = ensure(lang);
		const routes = (tree.routes ??= {}) as LocaleTree;
		routes[name] = data;
	}

	for (const [path, data] of Object.entries(pageFiles)) {
		const match = /\/locales\/([^/]+)\/_modules\/(.+)\.json$/.exec(path);
		if (!match) continue;
		const [, lang, name] = match;
		const tree = ensure(lang);
		const pages = (tree.pages ??= {}) as LocaleTree;
		pages[name] = data;
	}

	return out;
}

const messages = buildMessages();

let currentLocale = $state<string>('zh-CN');

export function availableLocales(): string[] {
	return Object.keys(messages);
}

export function getLocale(): string {
	return currentLocale;
}

export function setLocale(locale: string): void {
	if (!messages[locale]) {
		console.warn(`[i18n] unsupported locale "${locale}", falling back to zh-CN`);
		locale = 'zh-CN';
	}
	currentLocale = locale;
	if (browser) {
		document.documentElement.lang = locale;
	}
}

function lookup(tree: LocaleTree | undefined, dottedKey: string): unknown {
	if (!tree) return undefined;
	let node: unknown = tree;
	for (const seg of dottedKey.split('.')) {
		if (node && typeof node === 'object' && seg in (node as Record<string, unknown>)) {
			node = (node as Record<string, unknown>)[seg];
		} else {
			return undefined;
		}
	}
	return node;
}

function splitKey(key: string, opts?: { ns?: string }): { ns?: string; key: string } {
	if (!opts?.ns) {
		const colon = key.indexOf(':');
		if (colon > 0) {
			return { ns: key.slice(0, colon), key: key.slice(colon + 1) };
		}
	}
	return { ns: opts?.ns, key };
}

function resolve(
	lang: string,
	rawKey: string,
	opts?: { ns?: string },
): string | undefined {
	const root = messages[lang];
	if (!root) return undefined;
	const { ns, key } = splitKey(rawKey, opts);
	if (ns) {
		const value = lookup(root[ns] as LocaleTree | undefined, key);
		return typeof value === 'string' ? value : undefined;
	}
	const direct = lookup(root, key);
	if (typeof direct === 'string') return direct;
	// 未指定命名空间时回退 common 命名空间（动作/布局/抽屉等通用文案）
	const common = lookup(root.common as LocaleTree | undefined, key);
	return typeof common === 'string' ? common : undefined;
}

export function exists(key: string, opts?: { ns?: string }): boolean {
	return resolve(currentLocale, key, opts) !== undefined;
}

export function t(
	key: string,
	params?: Record<string, string | number | boolean | null | undefined>,
	opts?: { ns?: string },
): string {
	let text = resolve(currentLocale, key, opts);
	if (text === undefined && currentLocale !== 'zh-CN') {
		text = resolve('zh-CN', key, opts);
	}
	if (text === undefined) return key;
	if (!params) return text;
	return text.replace(/\{\{(\w+)\}\}/g, (_m, name: string) => {
		const value = params[name];
		return value === undefined || value === null ? '' : String(value);
	});
}

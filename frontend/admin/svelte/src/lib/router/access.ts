import type { permissionservicev1_MenuRouteItem } from '#api/generated/admin/service/v1/index.js';
import { hasAccess } from '#lib/core/access.svelte.js';
import type { AppRoute, RouteMeta } from './types';
import { normalizePageKey } from './pages';

const LAYOUT_COMPONENTS = new Set(['BasicLayout', 'Layout', 'MainLayout']);

export function isLayoutComponent(component?: string): boolean {
	return !!component && LAYOUT_COMPONENTS.has(component);
}

export function normalizePath(path: string): string {
	if (!path) return '/';
	let p = path.startsWith('/') ? path : `/${path}`;
	if (p.length > 1) p = p.replace(/\/+$/, '');
	return p || '/';
}

export function resolveFullPath(parentPath: string, path: string): string {
	if (path.startsWith('/')) return normalizePath(path);
	const base = parentPath.replace(/\/+$/, '');
	const child = path.replace(/^\/+/, '');
	return normalizePath(base ? `${base}/${child}` : `/${child}`);
}

/** frontend 模式：按 meta.authority 过滤整棵路由树（子树过滤） */
export function filterFrontendRoutes(routes: AppRoute[]): AppRoute[] {
	const result: AppRoute[] = [];
	for (const route of routes) {
		if (route.meta?.authority && !hasAccess(route.meta.authority)) continue;
		const hasOwnPage = !!route.component && !isLayoutComponent(route.component);
		const children = route.children ? filterFrontendRoutes(route.children) : undefined;
		if (
			route.children &&
			route.children.length > 0 &&
			(!children || children.length === 0) &&
			!hasOwnPage
		) {
			continue;
		}
		result.push({ ...route, children });
	}
	return result;
}

/** backend 模式：GetNavigation 返回的 MenuRouteItem[] → AppRoute[] */
export function mapBackendRoutes(items?: permissionservicev1_MenuRouteItem[]): AppRoute[] {
	if (!items?.length) return [];
	const result: AppRoute[] = [];
	for (const item of items) {
		if (!item.path) continue;
		const metaRaw = (item.meta ?? {}) as Record<string, unknown>;
		const meta: RouteMeta = {};
		if (typeof metaRaw.title === 'string') meta.title = metaRaw.title;
		if (typeof metaRaw.icon === 'string') meta.icon = metaRaw.icon;
		if (typeof metaRaw.order === 'number') meta.order = metaRaw.order;
		if (Array.isArray(metaRaw.authority) && metaRaw.authority.length > 0) {
			meta.authority = metaRaw.authority as string[];
		}
		if (metaRaw.hideInMenu === true) meta.hideInMenu = true;
		if (metaRaw.hideInTab === true) meta.hideInTab = true;
		if (metaRaw.hideChildrenInMenu === true) meta.hideChildrenInMenu = true;
		if (metaRaw.keepAlive === true) meta.keepAlive = true;
		if (metaRaw.affixTab === true) meta.affixTab = true;
		if (typeof metaRaw.activePath === 'string') meta.activeMenu = metaRaw.activePath;

		const hasChildren = !!item.children?.length;
		let component: string | undefined;
		if (isLayoutComponent(item.component) || (!item.component && hasChildren)) {
			component = 'BasicLayout';
		} else if (item.component) {
			component = normalizePageKey(item.component);
		}

		result.push({
			name: item.name,
			path: item.path,
			redirect: item.redirect,
			component,
			meta,
			children: hasChildren ? mapBackendRoutes(item.children) : undefined,
		});
	}
	return result;
}

export interface FlatRoute {
	fullPath: string;
	component?: string;
	meta: RouteMeta;
	params: string[];
	regex?: RegExp;
	redirect?: string;
	hasPage: boolean;
	keepAlive: boolean;
}

export function flattenRoutes(
	routes: AppRoute[],
	parentPath = '',
	parentKeepAlive = false,
): FlatRoute[] {
	const out: FlatRoute[] = [];
	for (const route of routes) {
		const fullPath = resolveFullPath(parentPath, route.path);
		const hasPage = !!route.component && !isLayoutComponent(route.component);
		const keepAlive = parentKeepAlive || !!route.meta?.keepAlive;
		const params: string[] = [];
		let regex: RegExp | undefined;
		if (fullPath.includes(':')) {
			const pattern = fullPath
				.split('/')
				.map((seg) => {
					if (seg.startsWith(':')) {
						params.push(seg.slice(1));
						return '([^/]+)';
					}
					return seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
				})
				.join('/');
			regex = new RegExp(`^${pattern}$`);
		}
		out.push({
			fullPath,
			component: route.component,
			meta: route.meta ?? {},
			params,
			regex,
			redirect: route.redirect,
			hasPage,
			keepAlive,
		});
		if (route.children?.length) {
			out.push(...flattenRoutes(route.children, fullPath, keepAlive));
		}
	}
	return out;
}

export function matchRoute(
	pathname: string,
	flats: FlatRoute[],
): { flat: FlatRoute; params: Record<string, string> } | null {
	const normalized = normalizePath(pathname);
	let best: { flat: FlatRoute; params: Record<string, string>; score: number } | null = null;
	for (const flat of flats) {
		if (!flat.hasPage) continue;
		if (flat.regex) {
			const m = flat.regex.exec(normalized);
			if (!m) continue;
			const params: Record<string, string> = {};
			flat.params.forEach((name, idx) => {
				params[name] = decodeURIComponent(m[idx + 1] ?? '');
			});
			const score = flat.fullPath.replace(/:[^/]+/g, '').length;
			if (!best || score > best.score) best = { flat, params, score };
		} else if (flat.fullPath === normalized) {
			return { flat, params: {} };
		}
	}
	return best ? { flat: best.flat, params: best.params } : null;
}

export function findRedirect(pathname: string, flats: FlatRoute[]): string | undefined {
	const normalized = normalizePath(pathname);
	return flats.find((f) => !f.hasPage && f.redirect && f.fullPath === normalized)?.redirect;
}

export interface MenuNode {
	fullPath: string;
	title?: string;
	icon?: string;
	order?: number;
	children?: MenuNode[];
}

export function buildMenu(routes: AppRoute[], parentPath = ''): MenuNode[] {
	const nodes: MenuNode[] = [];
	for (const route of routes) {
		const fullPath = resolveFullPath(parentPath, route.path);
		const meta = route.meta ?? {};
		if (meta.hideInMenu) continue;
		const hasPage = !!route.component && !isLayoutComponent(route.component);
		const childNodes = route.children ? buildMenu(route.children, fullPath) : [];
		if (route.children && route.children.length > 0) {
			if (childNodes.length === 0 && !hasPage) continue;
			nodes.push({
				fullPath,
				title: meta.title,
				icon: meta.icon,
				order: meta.order,
				children: childNodes,
			});
		} else if (hasPage) {
			nodes.push({
				fullPath,
				title: meta.title,
				icon: meta.icon,
				order: meta.order,
			});
		}
	}
	nodes.sort((a, b) => (a.order ?? 9999) - (b.order ?? 9999) || a.fullPath.localeCompare(b.fullPath));
	return nodes;
}

export function pickDefaultPath(flats: FlatRoute[]): string {
	const pagePaths = flats.filter((f) => f.hasPage && !f.regex).map((f) => f.fullPath);
	for (const candidate of ['/analytics', '/workspace', '/profile', '/inbox']) {
		if (pagePaths.includes(candidate)) return candidate;
	}
	return pagePaths[0] ?? '/profile';
}

import type {
	permissionservicev1_Menu,
	permissionservicev1_SyncMenusRequest,
} from '#api/generated/admin/service/v1/index.js';
import type { AppRoute } from './types.js';
import { isLayoutComponent } from './access.js';
import { normalizePageKey } from './pages.js';

function routeToMenu(
	route: AppRoute,
	depth: number,
	translate: (key: string) => string,
): permissionservicev1_Menu | null {
	if (!route.path || !route.name) return null;
	// 顶层目录节点补绝对路径（与 DefaultMenus / 其它三端约定一致）
	const path = depth === 0 && !route.path.startsWith('/') ? `/${route.path}` : route.path;
	const component =
		depth === 0 || isLayoutComponent(route.component)
			? 'BasicLayout'
			: route.component
				? `app/${normalizePageKey(route.component)}/index.vue`
				: undefined;
	const meta = route.meta;
	const menu = {
		name: route.name,
		path,
		type: depth === 0 ? 'CATALOG' : 'MENU',
		component,
		redirect: route.redirect,
		meta: meta
			? {
					title: meta.title ? translate(meta.title) : undefined,
					icon: meta.icon,
					order: meta.order,
					hideInMenu: meta.hideInMenu,
					hideChildrenInMenu: meta.hideChildrenInMenu,
					hideInTab: meta.hideInTab,
					keepAlive: meta.keepAlive,
					affixTab: meta.affixTab,
					authority: meta.authority,
				}
			: undefined,
		children: undefined,
	} as permissionservicev1_Menu;

	if (route.children?.length) {
		const children = route.children
			.map((child) => routeToMenu(child, depth + 1, translate))
			.filter((item): item is permissionservicev1_Menu => item !== null);
		if (children.length > 0) menu.children = children;
	}

	return menu;
}

/**
 * 将前端静态业务路由树转换为菜单同步请求。
 * 固定走 MERGE：保 ID、不废角色授权；component 串与现有三端一致（BasicLayout / app/<p>/index.vue）。
 */
export function buildSyncMenusRequest(
	routes: AppRoute[],
	translate: (key: string) => string,
): permissionservicev1_SyncMenusRequest {
	const items = routes
		.map((route) => routeToMenu(route, 0, translate))
		.filter((item): item is permissionservicev1_Menu => item !== null);
	return { items, mode: 'MERGE' };
}

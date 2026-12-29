export interface RouteMeta {
	title?: string;
	icon?: string;
	order?: number;
	authority?: string[];
	keepAlive?: boolean;
	affixTab?: boolean;
	hideInMenu?: boolean;
	hideInTab?: boolean;
	hideChildrenInMenu?: boolean;
	activeMenu?: string;
}

export interface AppRoute {
	name?: string;
	path: string;
	redirect?: string;
	/** 顶层为 'BasicLayout'；子页为页面 key（对应 src/lib/pages/app/<key>/index.svelte） */
	component?: string;
	meta?: RouteMeta;
	children?: AppRoute[];
}

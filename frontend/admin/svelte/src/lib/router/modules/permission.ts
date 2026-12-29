import type { AppRoute } from '../types';

const permission: AppRoute[] = [
	{
		path: '/permission',
		name: 'PermissionManagement',
		component: 'BasicLayout',
		redirect: '/permission/codes',
		meta: {
			order: 2002,
			icon: 'lucide:shield-check',
			title: 'routes.permission.moduleName',
			keepAlive: true,
			authority: ['sys:platform_admin', 'sys:tenant_manager'],
		},
		children: [
			{
				path: 'codes',
				name: 'PermissionPointManagement',
				component: 'permission/permission',
				meta: {
					order: 1,
					icon: 'lucide:shield-ellipsis',
					title: 'routes.permission.code',
					authority: ['sys:platform_admin'],
				},
			},
			{
				path: 'menus',
				name: 'MenuManagement',
				component: 'permission/menu',
				meta: {
					order: 2,
					icon: 'lucide:square-menu',
					title: 'routes.permission.menu',
					authority: ['sys:platform_admin'],
				},
			},
			{
				path: 'apis',
				name: 'APIManagement',
				component: 'permission/api',
				meta: {
					order: 3,
					icon: 'lucide:route',
					title: 'routes.permission.api',
					authority: ['sys:platform_admin'],
				},
			},
			{
				path: 'roles',
				name: 'RoleManagement',
				component: 'permission/role',
				meta: {
					order: 4,
					icon: 'lucide:shield-user',
					title: 'routes.permission.role',
					authority: ['sys:platform_admin', 'sys:tenant_manager'],
				},
			},
		],
	},
];

export default permission;

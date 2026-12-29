import type { AppRoute } from '../types';

const opm: AppRoute[] = [
	{
		path: '/opm',
		name: 'OrganizationalPersonnelManagement',
		component: 'BasicLayout',
		redirect: '/opm/users',
		meta: {
			order: 2001,
			icon: 'lucide:users',
			title: 'routes.opm.moduleName',
			keepAlive: true,
			authority: ['sys:platform_admin', 'sys:tenant_manager'],
		},
		children: [
			{
				path: 'org-units',
				name: 'OrgUnitManagement',
				component: 'opm/org-unit',
				meta: {
					order: 1,
					icon: 'lucide:layers',
					title: 'routes.opm.orgUnit',
					authority: ['sys:platform_admin', 'sys:tenant_manager'],
				},
			},
			{
				path: 'positions',
				name: 'PositionManagement',
				component: 'opm/position',
				meta: {
					order: 2,
					icon: 'lucide:briefcase',
					title: 'routes.opm.position',
					authority: ['sys:platform_admin', 'sys:tenant_manager'],
				},
			},
			{
				path: 'users',
				name: 'UserManagement',
				component: 'opm/user/list',
				meta: {
					order: 3,
					icon: 'lucide:user',
					title: 'routes.opm.user',
					authority: ['sys:platform_admin', 'sys:tenant_manager'],
				},
			},
			{
				path: 'users/detail/:id',
				name: 'UserDetail',
				component: 'opm/user/detail',
				meta: {
					hideInMenu: true,
					title: 'routes.opm.userDetail',
					authority: ['sys:platform_admin', 'sys:tenant_manager'],
				},
			},
		],
	},
];

export default opm;

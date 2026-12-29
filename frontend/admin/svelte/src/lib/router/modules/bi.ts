import type { AppRoute } from '../types';

const routes: AppRoute[] = [
	{
		name: 'BI',
		path: '/bi',
		component: 'BasicLayout',
		meta: {
			icon: 'lucide:bar-chart-3',
			order: 2,
			title: 'routes.bi.title',
			authority: ['sys:platform_admin', 'sys:tenant_manager'],
		},
		children: [
			{
				name: 'BiDashboard',
				path: '/bi/dashboard',
				component: 'bi/dashboard',
				meta: {
					order: 1,
					icon: 'lucide:bar-chart-big',
					title: 'routes.bi.dashboard',
					authority: ['sys:platform_admin', 'sys:tenant_manager'],
				},
			},
			{
				name: 'BiDesigner',
				path: '/bi/designer',
				component: 'bi/designer',
				meta: {
					order: 2,
					icon: 'lucide:pencil-ruler',
					title: 'routes.bi.designer',
					authority: ['sys:platform_admin', 'sys:tenant_manager'],
				},
			},
			{
				name: 'BiManage',
				path: '/bi/manage',
				component: 'bi/manage',
				meta: {
					order: 3,
					icon: 'lucide:layout-dashboard',
					title: 'routes.bi.manage',
					authority: ['sys:platform_admin', 'sys:tenant_manager'],
				},
			},
		],
	},
];

export default routes;

import type { AppRoute } from '../types';

const routes: AppRoute[] = [
	{
		name: 'Dashboard',
		path: '/dashboard',
		component: 'BasicLayout',
		meta: {
			icon: 'lucide:layout-dashboard',
			order: 1,
			title: 'routes.dashboard.title',
			authority: ['sys:platform_admin', 'sys:tenant_manager'],
		},
		children: [
			{
				name: 'Analytics',
				path: '/analytics',
				component: 'dashboard/analytics',
				meta: {
					order: 1,
					affixTab: true,
					icon: 'lucide:area-chart',
					title: 'routes.dashboard.analytics',
					authority: ['sys:platform_admin', 'sys:tenant_manager'],
				},
			},
			{
				name: 'Workspace',
				path: '/workspace',
				component: 'dashboard/workspace',
				meta: {
					order: 2,
					icon: 'lucide:armchair',
					title: 'routes.dashboard.workspace',
					authority: ['sys:platform_admin', 'sys:tenant_manager'],
				},
			},
		],
	},
];

export default routes;

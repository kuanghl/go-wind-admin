import type { AppRoute } from '../types';

const tenant: AppRoute[] = [
	{
		path: '/tenant',
		name: 'TenantManagement',
		component: 'BasicLayout',
		redirect: '/tenant/members',
		meta: {
			order: 2000,
			icon: 'lucide:building-2',
			title: 'routes.tenant.moduleName',
			authority: ['sys:platform_admin'],
		},
		children: [
			{
				path: 'members',
				name: 'TenantMemberManagement',
				component: 'tenant/tenant',
				meta: {
					order: 1,
					icon: 'lucide:users',
					title: 'routes.tenant.member',
					authority: ['sys:platform_admin'],
				},
			},
			{
				path: 'plans',
				name: 'PlanManagement',
				component: 'tenant/plan',
				meta: {
					order: 2,
					icon: 'lucide:package',
					title: 'routes.tenant.plan',
					authority: ['sys:platform_admin'],
				},
			},
		],
	},
];

export default tenant;

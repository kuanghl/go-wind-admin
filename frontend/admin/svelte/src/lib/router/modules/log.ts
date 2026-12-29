import type { AppRoute } from '../types';

const log: AppRoute[] = [
	{
		path: '/log',
		name: 'LogAuditManagement',
		component: 'BasicLayout',
		redirect: '/log/login-audit-logs',
		meta: {
			order: 2004,
			icon: 'lucide:logs',
			title: 'routes.log.moduleName',
			keepAlive: true,
			authority: ['sys:platform_admin'],
		},
		children: [
			{
				path: 'login-audit-logs',
				name: 'LoginAuditLog',
				component: 'log/login-audit-log',
				meta: {
					order: 1,
					icon: 'lucide:user-lock',
					title: 'routes.log.loginAuditLog',
					authority: ['sys:platform_admin'],
				},
			},
			{
				path: 'api-audit-logs',
				name: 'ApiAuditLog',
				component: 'log/api-audit-log',
				meta: {
					order: 2,
					icon: 'lucide:file-clock',
					title: 'routes.log.apiAuditLog',
					authority: ['sys:platform_admin'],
				},
			},
			{
				path: 'operation-audit-logs',
				name: 'OperationAuditLog',
				component: 'log/operation-audit-log',
				meta: {
					order: 3,
					icon: 'lucide:shield-ellipsis',
					title: 'routes.log.operationAuditLog',
					authority: ['sys:platform_admin'],
				},
			},
			{
				path: 'data-access-audit-logs',
				name: 'DataAccessAuditLog',
				component: 'log/data-access-audit-log',
				meta: {
					order: 4,
					icon: 'lucide:shield-check',
					title: 'routes.log.dataAccessAuditLog',
					authority: ['sys:platform_admin'],
				},
			},
			{
				path: 'permission-audit-logs',
				name: 'PermissionAuditLog',
				component: 'log/permission-audit-log',
				meta: {
					order: 5,
					icon: 'lucide:shield-alert',
					title: 'routes.log.permissionAuditLog',
					authority: ['sys:platform_admin'],
				},
			},
			{
				path: 'policy-evaluation-logs',
				name: 'PolicyEvaluationLog',
				component: 'log/policy-evaluation-log',
				meta: {
					order: 6,
					icon: 'lucide:gavel',
					title: 'routes.log.policyEvaluationLog',
					authority: ['sys:platform_admin'],
				},
			},
			{
				path: 'redis-cache-monitor',
				name: 'RedisCacheMonitor',
				component: 'log/redis-cache-monitor',
				meta: {
					order: 7,
					icon: 'lucide:database',
					title: 'routes.log.redisCacheMonitor',
					authority: ['sys:platform_admin'],
				},
			},
		],
	},
];

export default log;

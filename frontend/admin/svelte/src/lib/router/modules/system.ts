import type { AppRoute } from '../types';

const system: AppRoute[] = [
	{
		path: '/system',
		name: 'System',
		component: 'BasicLayout',
		redirect: '/system/dict',
		meta: {
			order: 2005,
			icon: 'lucide:settings',
			title: 'routes.system.moduleName',
			keepAlive: true,
			authority: ['sys:platform_admin', 'sys:tenant_manager'],
		},
		children: [
			{
				path: 'dict',
				name: 'DictManagement',
				component: 'system/dict',
				meta: {
					order: 1,
					icon: 'lucide:library-big',
					title: 'routes.system.dict',
					authority: ['sys:platform_admin'],
				},
			},
			{
				path: 'files',
				name: 'FileManagement',
				component: 'system/file',
				meta: {
					order: 2,
					icon: 'lucide:file-search',
					title: 'routes.system.file',
					authority: ['sys:platform_admin', 'sys:tenant_manager'],
				},
			},
			{
				path: 'tasks',
				name: 'TaskManagement',
				component: 'system/task',
				meta: {
					order: 3,
					icon: 'lucide:list-todo',
					title: 'routes.system.task',
					authority: ['sys:platform_admin', 'sys:tenant_manager'],
				},
			},
			{
				path: 'login-policies',
				name: 'LoginPolicyManagement',
				component: 'system/login-policy',
				meta: {
					order: 4,
					icon: 'lucide:shield-x',
					title: 'routes.system.loginPolicy',
					authority: ['sys:platform_admin'],
				},
			},
			{
				path: 'languages',
				name: 'LanguageManagement',
				component: 'system/language',
				meta: {
					order: 5,
					icon: 'lucide:globe',
					title: 'routes.system.language',
					authority: ['sys:platform_admin'],
				},
			},
			{
				path: 'online-sessions',
				name: 'OnlineSessionManagement',
				component: 'system/online-session',
				meta: {
					order: 6,
					icon: 'lucide:monitor',
					title: 'routes.system.onlineSessions',
					authority: ['sys:platform_admin'],
				},
			},
			{
				path: 'server-monitor',
				name: 'ServerMonitor',
				component: 'system/server-monitor',
				meta: {
					order: 7,
					icon: 'lucide:activity',
					title: 'routes.system.serverMonitor',
					authority: ['sys:platform_admin'],
				},
			},
			{
				path: 'monitor-alerts',
				name: 'MonitorAlertRule',
				component: 'system/monitor-alert',
				meta: {
					order: 8,
					icon: 'lucide:bell-plus',
					title: 'routes.system.monitorAlerts',
					authority: ['sys:platform_admin'],
				},
			},
			{
				path: 'scripts',
				name: 'ScriptManagement',
				component: 'system/script',
				meta: {
					order: 9,
					icon: 'lucide:file-code-2',
					title: 'routes.system.scripts',
					authority: ['sys:platform_admin'],
				},
			},
			{
				path: 'configs',
				name: 'ConfigManagement',
				component: 'system/config',
				meta: {
					order: 10,
					icon: 'lucide:sliders-horizontal',
					title: 'routes.system.config',
					authority: ['sys:platform_admin'],
				},
			},
			{
				path: 'access-keys',
				name: 'AccessKeyManagement',
				component: 'system/access-key',
				meta: {
					order: 11,
					icon: 'lucide:key-round',
					title: 'routes.system.accessKeys',
					authority: ['sys:platform_admin'],
				},
			},
			{
				path: 'print-templates',
				name: 'PrintTemplateManagement',
				component: 'system/print-template',
				meta: {
					order: 12,
					icon: 'lucide:printer',
					title: 'routes.system.printTemplates',
					authority: ['sys:platform_admin', 'sys:tenant_manager'],
				},
			},
		],
	},
];

export default system;

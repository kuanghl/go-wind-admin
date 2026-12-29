import type { AppRoute } from '../types';

const notification: AppRoute[] = [
	{
		path: '/notification',
		name: 'NotificationManagement',
		redirect: '/notification/channels',
		component: 'BasicLayout',
		meta: {
			order: 2006,
			icon: 'lucide:bell-ring',
			title: 'routes.notification.moduleName',
			keepAlive: true,
			authority: ['sys:platform_admin', 'sys:tenant_manager'],
		},
		children: [
			{
				path: 'channels',
				name: 'NotificationChannelManagement',
				component: 'notification/channel',
				meta: {
					order: 1,
					icon: 'lucide:mail',
					title: 'routes.notification.channels',
					authority: ['sys:platform_admin', 'sys:tenant_manager'],
				},
			},
			{
				path: 'rules',
				name: 'NotificationRuleManagement',
				component: 'notification/rule',
				meta: {
					order: 2,
					icon: 'lucide:git-branch',
					title: 'routes.notification.rules',
					authority: ['sys:platform_admin'],
				},
			},
			{
				path: 'deliveries',
				name: 'NotificationDeliveryManagement',
				component: 'notification/delivery',
				meta: {
					order: 3,
					icon: 'lucide:send',
					title: 'routes.notification.deliveries',
					authority: ['sys:platform_admin'],
				},
			},
			{
				path: 'templates',
				name: 'NotificationTemplateManagement',
				component: 'notification/template',
				meta: {
					order: 4,
					icon: 'lucide:layout-template',
					title: 'routes.notification.templates',
					authority: ['sys:platform_admin'],
				},
			},
		],
	},
];

export default notification;

import type { AppRoute } from '../types';

const internalMessage: AppRoute[] = [
	{
		path: '/internal-message',
		name: 'InternalMessageManagement',
		redirect: '/internal-message/messages',
		component: 'BasicLayout',
		meta: {
			order: 2003,
			icon: 'lucide:mail',
			title: 'routes.internalMessage.moduleName',
			keepAlive: true,
			authority: ['sys:platform_admin', 'sys:tenant_manager'],
		},
		children: [
			{
				path: 'messages',
				name: 'InternalMessageList',
				component: 'internal-message/message',
				meta: {
					order: 1,
					icon: 'lucide:message-circle-more',
					title: 'routes.internalMessage.internalMessage',
					authority: ['sys:platform_admin', 'sys:tenant_manager'],
				},
			},
			{
				path: 'messages/create',
				name: 'InternalMessageCreate',
				component: 'internal-message/message/editor',
				meta: {
					title: 'routes.internalMessage.internalMessageCreate',
					hideInMenu: true,
					activeMenu: '/internal-message/messages',
					authority: ['sys:platform_admin', 'sys:tenant_manager'],
				},
			},
			{
				path: 'messages/edit/:id',
				name: 'InternalMessageEdit',
				component: 'internal-message/message/editor',
				meta: {
					title: 'routes.internalMessage.internalMessageEdit',
					hideInMenu: true,
					activeMenu: '/internal-message/messages',
					authority: ['sys:platform_admin', 'sys:tenant_manager'],
				},
			},
			{
				path: 'categories',
				name: 'InternalMessageCategoryManagement',
				component: 'internal-message/category',
				meta: {
					order: 2,
					icon: 'lucide:calendar-check',
					title: 'routes.internalMessage.internalMessageCategory',
					authority: ['sys:platform_admin'],
				},
			},
		],
	},
];

export default internalMessage;

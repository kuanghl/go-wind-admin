import type { AppRoute } from '../types';

const inbox: AppRoute[] = [
	{
		path: '/inbox',
		name: 'Inbox',
		component: 'BasicLayout',
		meta: {
			title: 'routes.profile.internalMessage',
			icon: 'lucide:message-circle-more',
			hideInMenu: true,
		},
		children: [
			{
				path: '/inbox',
				name: 'InboxPage',
				component: 'internal-message/inbox',
				meta: {
					title: 'routes.profile.internalMessage',
					icon: 'lucide:message-circle-more',
					hideInMenu: true,
				},
			},
		],
	},
];

export default inbox;

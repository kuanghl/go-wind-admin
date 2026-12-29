import type { AppRoute } from '../types';

const profile: AppRoute[] = [
	{
		path: '/profile',
		name: 'Profile',
		component: 'BasicLayout',
		meta: {
			title: 'routes.profile.settings',
			icon: 'lucide:user-pen',
			hideInMenu: true,
		},
		children: [
			{
				path: '/profile',
				name: 'UserProfile',
				component: 'opm/user/profile',
				meta: {
					title: 'routes.profile.settings',
					icon: 'lucide:user-pen',
					hideInMenu: true,
				},
			},
		],
	},
];

export default profile;

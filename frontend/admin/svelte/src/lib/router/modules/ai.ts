import type { AppRoute } from '../types';

const ai: AppRoute[] = [
	{
		path: '/ai',
		name: 'AiAssistant',
		redirect: '/ai/chat',
		component: 'BasicLayout',
		meta: {
			order: 2007,
			icon: 'lucide:sparkles',
			title: 'routes.ai.moduleName',
			keepAlive: true,
		},
		children: [
			{
				path: 'chat',
				name: 'AiChat',
				component: 'ai/chat',
				meta: {
					order: 1,
					icon: 'lucide:message-circle',
					title: 'routes.ai.chat',
					keepAlive: true,
				},
			},
			{
				path: 'knowledge',
				name: 'AiKnowledgeManagement',
				component: 'ai/knowledge',
				meta: {
					order: 3,
					icon: 'lucide:book-open',
					title: 'routes.ai.knowledge',
					authority: ['sys:platform_admin'],
				},
			},
			{
				path: 'query',
				name: 'AiQuery',
				component: 'ai/query',
				meta: {
					order: 2,
					icon: 'lucide:search-code',
					title: 'routes.ai.query',
					authority: ['sys:platform_admin'],
				},
			},
			{
				path: 'agents',
				name: 'AiAgentApps',
				component: 'ai/agent',
				meta: {
					order: 5,
					icon: 'lucide:workflow',
					title: 'routes.ai.agents',
					keepAlive: true,
				},
			},
			{
				path: 'usage',
				name: 'AiUsage',
				component: 'ai/usage',
				meta: {
					order: 4,
					icon: 'lucide:bar-chart-3',
					title: 'routes.ai.usage',
				},
			},
			{
				path: 'providers',
				name: 'AiProviderManagement',
				component: 'ai/provider',
				meta: {
					order: 6,
					icon: 'lucide:cpu',
					title: 'routes.ai.providers',
					authority: ['sys:platform_admin'],
				},
			},
		],
	},
];

export default ai;

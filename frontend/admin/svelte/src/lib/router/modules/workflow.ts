import type { AppRoute } from '../types';

const routes: AppRoute[] = [
	{
		name: 'Workflow',
		path: '/workflow',
		component: 'BasicLayout',
		meta: {
			icon: 'lucide:git-branch',
			order: 3,
			title: 'routes.workflow.title',
			authority: ['sys:platform_admin', 'sys:tenant_manager'],
		},
		children: [
			{
				name: 'WorkflowApprovalCenter',
				path: '/workflow/approval-center',
				component: 'workflow/approval-center',
				meta: {
					order: 1,
					icon: 'lucide:check-check',
					title: 'routes.workflow.approvalCenter',
					authority: ['sys:platform_admin', 'sys:tenant_manager'],
				},
			},
			{
				name: 'WorkflowLeaveDemo',
				path: '/workflow/leave-demo',
				component: 'workflow/leave-demo',
				meta: {
					order: 2,
					icon: 'lucide:plane',
					title: 'routes.workflow.leaveDemo',
					authority: ['sys:platform_admin', 'sys:tenant_manager'],
				},
			},
		],
	},
];

export default routes;

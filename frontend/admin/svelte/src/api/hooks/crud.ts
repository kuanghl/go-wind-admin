import { makeUpdateMask, type PaginationQuery } from '@go-wind/admin-core';
import { apiClient } from '#api/client.js';
import type { CrudDataSource } from '#lib/components/crud/EntityCrudPage.svelte';

type AnyRecord = Record<string, unknown>;

function toPaging(query: PaginationQuery): never {
	return query.toRawParams() as never;
}

function standardCrud(cfg: {
	list: (params: never) => Promise<{ items?: unknown[] | undefined; total?: string | number | undefined }>;
	create?: (req: { data: AnyRecord }) => Promise<unknown>;
	update?: (req: { id: string; data: AnyRecord; updateMask: (string) }) => Promise<unknown>;
	remove?: (req: { id: string }) => Promise<unknown>;
}): CrudDataSource {
	return {
		list: (query) => cfg.list(toPaging(query)),
		create: cfg.create ? (values) => cfg.create!({ data: values }) : undefined,
		update: cfg.update
			? (id, values) =>
					cfg.update!({
						id,
						data: values,
						updateMask: makeUpdateMask(Object.keys(values)),
					})
			: undefined,
		remove: cfg.remove ? (id) => cfg.remove!({ id }) : undefined,
	};
}

// ------------------------------- OPM / 权限 -------------------------------
export const orgUnitCrud = standardCrud({
	list: (p) => apiClient.orgUnitService.List(p),
	create: (r) => apiClient.orgUnitService.Create(r as never),
	update: (r) => apiClient.orgUnitService.Update(r as never),
	remove: (r) => apiClient.orgUnitService.Delete(r as never),
});

export const userCrud: CrudDataSource = {
	list: (query) => apiClient.userService.List(toPaging(query) as never),
	create: (values) => {
		const { password, ...data } = values;
		return apiClient.userService.Create({ data: data as never, password: String(password ?? '') });
	},
	update: (id, values) => {
		const { password, ...data } = values;
		return apiClient.userService.Update({
			id,
			data: data as never,
			password: password ? String(password) : undefined,
			updateMask: makeUpdateMask(Object.keys(data)),
		});
	},
	remove: (id) => apiClient.userService.Delete({ id }),
};

export const roleCrud = standardCrud({
	list: (p) => apiClient.roleService.List(p),
	create: (r) => apiClient.roleService.Create(r as never),
	update: (r) => apiClient.roleService.Update(r as never),
	remove: (r) => apiClient.roleService.Delete(r as never),
});

export const menuCrud = standardCrud({
	list: (p) => apiClient.menuService.List(p),
	create: (r) => apiClient.menuService.Create(r as never),
	update: (r) => apiClient.menuService.Update(r as never),
	remove: (r) => apiClient.menuService.Delete(r as never),
});

export const apiCrud = standardCrud({
	list: (p) => apiClient.apiService.List(p),
	create: (r) => apiClient.apiService.Create(r as never),
	update: (r) => apiClient.apiService.Update(r as never),
	remove: (r) => apiClient.apiService.Delete(r as never),
});

export const permissionCrud = standardCrud({
	list: (p) => apiClient.permissionService.List(p),
	create: (r) => apiClient.permissionService.Create(r as never),
	update: (r) => apiClient.permissionService.Update(r as never),
	remove: (r) => apiClient.permissionService.Delete(r as never),
});

export const permissionGroupCrud = standardCrud({
	list: (p) => apiClient.permissionGroupService.List(p),
	create: (r) => apiClient.permissionGroupService.Create(r as never),
	update: (r) => apiClient.permissionGroupService.Update(r as never),
	remove: (r) => apiClient.permissionGroupService.Delete(r as never),
});

// ------------------------------- 系统 -------------------------------
export const dictTypeCrud = standardCrud({
	list: (p) => apiClient.dictTypeService.List(p),
	create: (r) => apiClient.dictTypeService.Create(r as never),
	update: (r) => apiClient.dictTypeService.Update(r as never),
	remove: (r) => apiClient.dictTypeService.Delete(r as never),
});

export const dictEntryCrud = standardCrud({
	list: (p) => apiClient.dictEntryService.List(p),
	create: (r) => apiClient.dictEntryService.Create(r as never),
	update: (r) => apiClient.dictEntryService.Update(r as never),
	remove: (r) => apiClient.dictEntryService.Delete(r as never),
});

export const languageCrud = standardCrud({
	list: (p) => apiClient.languageService.List(p),
	create: (r) => apiClient.languageService.Create(r as never),
	update: (r) => apiClient.languageService.Update(r as never),
	remove: (r) => apiClient.languageService.Delete(r as never),
});

export const loginPolicyCrud = standardCrud({
	list: (p) => apiClient.loginPolicyService.List(p),
	create: (r) => apiClient.loginPolicyService.Create(r as never),
	update: (r) => apiClient.loginPolicyService.Update(r as never),
	remove: (r) => apiClient.loginPolicyService.Delete(r as never),
});

export const configCrud = standardCrud({
	list: (p) => apiClient.configService.List(p),
	create: (r) => apiClient.configService.Create(r as never),
	update: (r) => apiClient.configService.Update(r as never),
	remove: (r) => apiClient.configService.Delete(r as never),
});

export const accessKeyCrud = standardCrud({
	list: (p) => apiClient.accessKeyService.List(p),
	create: (r) => apiClient.accessKeyService.Create(r as never),
	update: (r) => apiClient.accessKeyService.Update(r as never),
	remove: (r) => apiClient.accessKeyService.Delete(r as never),
});

export const onlineSessionCrud: CrudDataSource = {
	list: (query) => apiClient.onlineSessionService.ListOnlineSession(toPaging(query) as never),
};

// ------------------------------- 日志审计 -------------------------------
export const loginAuditLogCrud: CrudDataSource = {
	list: (query) => apiClient.loginAuditLogService.List(toPaging(query) as never),
};
export const operationAuditLogCrud: CrudDataSource = {
	list: (query) => apiClient.operationAuditLogService.List(toPaging(query) as never),
};
export const apiAuditLogCrud: CrudDataSource = {
	list: (query) => apiClient.apiAuditLogService.List(toPaging(query) as never),
};
export const dataAccessAuditLogCrud: CrudDataSource = {
	list: (query) => apiClient.dataAccessAuditLogService.List(toPaging(query) as never),
};
export const permissionAuditLogCrud: CrudDataSource = {
	list: (query) => apiClient.permissionAuditLogService.List(toPaging(query) as never),
};
export const policyEvaluationLogCrud: CrudDataSource = {
	list: (query) => apiClient.policyEvaluationLogService.List(toPaging(query) as never),
};

// ------------------------------- 通知 -------------------------------
export const notificationChannelCrud: CrudDataSource = {
	list: (query) => apiClient.notificationChannelService.ListNotificationChannel(toPaging(query) as never),
	create: (values) =>
		apiClient.notificationChannelService.CreateNotificationChannel({ data: values } as never),
	update: (id, values) =>
		apiClient.notificationChannelService.UpdateNotificationChannel({
			id,
			data: values,
			updateMask: makeUpdateMask(Object.keys(values)),
		} as never),
	remove: (id) =>
		apiClient.notificationChannelService.DeleteNotificationChannel({ id }),
};

export const notificationRuleCrud: CrudDataSource = {
	list: (query) => apiClient.notificationRuleService.ListNotificationRule(toPaging(query) as never),
	create: (values) =>
		apiClient.notificationRuleService.CreateNotificationRule({ data: values } as never),
	update: (id, values) =>
		apiClient.notificationRuleService.UpdateNotificationRule({
			id,
			data: values,
			updateMask: makeUpdateMask(Object.keys(values)),
		} as never),
	remove: (id) => apiClient.notificationRuleService.DeleteNotificationRule({ id }),
};

export const notificationTemplateCrud: CrudDataSource = {
	list: (query) => apiClient.notificationTemplateService.ListNotificationTemplate(toPaging(query) as never),
	create: (values) =>
		apiClient.notificationTemplateService.CreateNotificationTemplate({ data: values } as never),
	update: (id, values) =>
		apiClient.notificationTemplateService.UpdateNotificationTemplate({
			id,
			data: values,
			updateMask: makeUpdateMask(Object.keys(values)),
		} as never),
	remove: (id) => apiClient.notificationTemplateService.DeleteNotificationTemplate({ id }),
};

export const notificationDeliveryCrud: CrudDataSource = {
	list: (query) => apiClient.notificationService.ListNotificationDelivery(toPaging(query) as never),
};

// ------------------------------- 站内信 -------------------------------
export const internalMessageCategoryCrud = standardCrud({
	list: (p) => apiClient.internalMessageCategoryService.List(p),
	create: (r) => apiClient.internalMessageCategoryService.Create(r as never),
	update: (r) => apiClient.internalMessageCategoryService.Update(r as never),
	remove: (r) => apiClient.internalMessageCategoryService.Delete(r as never),
});

export const internalMessageCrud: CrudDataSource = {
	list: (query) => apiClient.internalMessageService.ListMessage(toPaging(query) as never),
	update: (id, values) =>
		apiClient.internalMessageService.UpdateMessage({
			id,
			data: values,
			updateMask: makeUpdateMask(Object.keys(values)),
		} as never),
	remove: (id) => apiClient.internalMessageService.DeleteMessage({ id } as never),
};

export const inboxCrud: CrudDataSource = {
	list: (query) => apiClient.internalMessageRecipientService.ListUserInbox(toPaging(query) as never),
};

// ------------------------------- 租户 / 套餐 -------------------------------
export const tenantCrud = standardCrud({
	list: (p) => apiClient.tenantService.List(p),
	create: (r) => apiClient.tenantService.Create(r as never),
	update: (r) => apiClient.tenantService.Update(r as never),
	remove: (r) => apiClient.tenantService.Delete(r as never),
});

export const planCrud = standardCrud({
	list: (p) => apiClient.planService.List(p),
	create: (r) => apiClient.planService.Create(r as never),
	update: (r) => apiClient.planService.Update(r as never),
	remove: (r) => apiClient.planService.Delete(r as never),
});

// ------------------------------- 文件 / 任务 / 监控 / 脚本 / 打印 -------------------------------
export const fileCrud = standardCrud({
	list: (p) => apiClient.fileService.List(p),
	create: (r) => apiClient.fileService.Create(r as never),
	update: (r) => apiClient.fileService.Update(r as never),
	remove: (r) => apiClient.fileService.Delete(r as never),
});

export const taskCrud = standardCrud({
	list: (p) => apiClient.taskService.List(p),
	create: (r) => apiClient.taskService.Create(r as never),
	update: (r) => apiClient.taskService.Update(r as never),
	remove: (r) => apiClient.taskService.Delete(r as never),
});

export const monitorAlertCrud: CrudDataSource = {
	list: (query) => apiClient.monitorAlertService.ListMonitorAlertRule(toPaging(query) as never),
	create: (values) =>
		apiClient.monitorAlertService.CreateMonitorAlertRule({ data: values } as never),
	update: (id, values) =>
		apiClient.monitorAlertService.UpdateMonitorAlertRule({
			id,
			data: values,
			updateMask: makeUpdateMask(Object.keys(values)),
		} as never),
	remove: (id) => apiClient.monitorAlertService.DeleteMonitorAlertRule({ id }),
};

export const scriptCrud = standardCrud({
	list: (p) => apiClient.scriptService.List(p),
	create: (r) => apiClient.scriptService.Create(r as never),
	update: (r) => apiClient.scriptService.Update(r as never),
	remove: (r) => apiClient.scriptService.Delete(r as never),
});

export const printTemplateCrud = standardCrud({
	list: (p) => apiClient.printTemplateService.List(p),
	create: (r) => apiClient.printTemplateService.Create(r as never),
	update: (r) => apiClient.printTemplateService.Update(r as never),
	remove: (r) => apiClient.printTemplateService.Delete(r as never),
});

// ------------------------------- AI -------------------------------
export const aiProviderCrud = standardCrud({
	list: (p) => apiClient.aiProviderService.List(p),
	create: (r) => apiClient.aiProviderService.Create(r as never),
	update: (r) => apiClient.aiProviderService.Update(r as never),
	remove: (r) => apiClient.aiProviderService.Delete(r as never),
});

export const aiKnowledgeBaseCrud = standardCrud({
	list: (p) => apiClient.aiKnowledgeBaseService.List(p),
	create: (r) => apiClient.aiKnowledgeBaseService.Create(r as never),
	update: (r) => apiClient.aiKnowledgeBaseService.Update(r as never),
	remove: (r) => apiClient.aiKnowledgeBaseService.Delete(r as never),
});

export const aiUsageLogCrud: CrudDataSource = {
	list: (query) => apiClient.aiUsageLogService.List(toPaging(query) as never),
};

export const aiAgentCrud: CrudDataSource = {
	list: (query) => apiClient.aiAgentService.List(toPaging(query) as never),
	create: (values) => apiClient.aiAgentService.Create({ data: values } as never),
	update: (id, values) =>
		apiClient.aiAgentService.Update({
			id,
			data: values,
			updateMask: makeUpdateMask(Object.keys(values)),
		} as never),
	remove: (id) => apiClient.aiAgentService.Delete({ id } as never),
};

// ------------------------------- BI / 工作流 -------------------------------
export const biDashboardCrud = standardCrud({
	list: (p) => apiClient.biDashboardService.List(p),
	create: (r) => apiClient.biDashboardService.Create(r as never),
	update: (r) => apiClient.biDashboardService.Update(r as never),
	remove: (r) => apiClient.biDashboardService.Delete(r as never),
});

export const workflowDefinitionCrud: CrudDataSource = {
	list: (query) => apiClient.workflowService.ListWorkflowDefinition(toPaging(query) as never),
};

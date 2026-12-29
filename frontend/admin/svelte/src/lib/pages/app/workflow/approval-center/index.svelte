<script lang="ts">
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { makeUpdateMask, PaginationQuery } from '@go-wind/admin-core';
	import { emptyTree, treeToDocument, type DesignerDocument } from '@go-wind/flow-designer-core';
	import type {
		workflowservicev1_AuditAction,
		workflowservicev1_GetTaskResponse,
		workflowservicev1_ListType,
	} from '#api/generated/admin/service/v1/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import ListTable, { type TableColumn } from '#lib/components/crud/ListTable.svelte';
	import SearchForm from '#lib/components/crud/SearchForm.svelte';
	import VueIsland from '#lib/components/island/VueIsland.svelte';
	import { loadFlowDesigner } from '#lib/components/island/designer-loaders.js';
	import { apiClient } from '#api/client.js';
	import { auth } from '#lib/core/auth.svelte.js';
	import { tenantState } from '#lib/core/tenant.svelte.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { tf } from '#lib/core/field-label.js';

	type Row = Record<string, unknown>;
	type TabKey = workflowservicev1_ListType | 'DEFINITIONS';

	const tc = (key: string) => t(key, undefined, { ns: 'common' });
	const tw = (key: string) => t(`pages.workflow.${key}`);

	let activeTab = $state<TabKey>('PENDING');

	// ------------- 我的任务（待办 / 已办 / 我的申请） -------------
	let taskRows = $state<Row[]>([]);
	let taskTotal = $state(0);
	let taskPage = $state(1);
	let taskPageSize = $state(10);
	let taskLoading = $state(false);
	let taskError = $state<string | null>(null);

	let auditOpen = $state(false);
	let auditTaskId = $state('');
	let auditComment = $state('');
	let auditTarget = $state('');
	let auditing = $state(false);

	let detailOpen = $state(false);
	let detailLoading = $state(false);
	let detailFailed = $state(false);
	let detail = $state<workflowservicev1_GetTaskResponse | null>(null);
	let detailLabel = $state('');

	let submitOpen = $state(false);
	let submitCode = $state('');
	let submitVersion = $state('');
	let submitFormData = $state('');
	let submitting = $state(false);

	// ------------- 流程定义 -------------
	let searchValues = $state<Record<string, string>>({ code: '' });
	let rows = $state<Row[]>([]);
	let total = $state(0);
	let page = $state(1);
	let pageSize = $state(10);
	let loading = $state(false);
	let loadError = $state<string | null>(null);

	let designerOpen = $state(false);
	let designing = $state<Row | null>(null);
	let designerDoc = $state<DesignerDocument | null>(null);
	let saving = $state(false);
	let islandApi = $state<{ getInstance: () => unknown } | null>(null);
	let createDefOpen = $state(false);
	let createDefCode = $state('');
	let createDefRemark = $state('');
	let creatingDef = $state(false);

	const platformScope = $derived(
		!tenantState.tenantId && !(auth.userInfo?.tenantId && auth.userInfo.tenantId !== '0'),
	);

	const tabs: Array<{ key: TabKey; label: string }> = [
		{ key: 'PENDING', label: 'tabPending' },
		{ key: 'DONE', label: 'tabDone' },
		{ key: 'SUBMITTED', label: 'tabSubmitted' },
		{ key: 'DEFINITIONS', label: 'tabDefinitions' },
	];

	const taskColumns = $derived<TableColumn[]>([
		{ key: 'instanceId', label: tw('colInstanceId') },
		{ key: 'taskId', label: tw('colTaskId') },
		{
			key: 'statusLabel',
			label: tw('colStatus'),
			formatter: (row) => String(row.auditAction ?? row.statusLabel ?? '-'),
		},
		{ key: 'createdAt', label: tw('colTime'), formatter: (row) => formatTime(row.createdAt) },
	]);

	const defColumns = $derived<TableColumn[]>([
		{ key: 'code', label: tf('code') },
		{ key: 'definitionStatus', label: tw('colStatusDef') },
		{ key: 'version', label: tw('colVersion'), align: 'right' },
		{ key: 'remark', label: tw('colRemark') },
		{ key: 'updatedAt', label: tw('colCreatedAt'), formatter: (row) => formatTime(row.updatedAt) },
	]);

	function formatTime(value: unknown): string {
		if (!value) return '-';
		const date = new Date(String(value));
		return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
	}

	async function loadTasks(): Promise<void> {
		if (activeTab === 'DEFINITIONS') return;
		taskLoading = true;
		taskError = null;
		try {
			const resp = await apiClient.workflowService.GetMyTasks({
				listType: activeTab,
				page: taskPage,
				pageSize: taskPageSize,
			});
			taskRows = (resp.items ?? []) as Row[];
			taskTotal = Number(resp.total ?? 0);
		} catch (error) {
			console.error('[Workflow] load my tasks failed:', error);
			taskError = getErrorMsg(error);
			toast.error(taskError);
		} finally {
			taskLoading = false;
		}
	}

	async function loadDefinitions(): Promise<void> {
		loading = true;
		loadError = null;
		try {
			const formValues = searchValues.code ? { code: searchValues.code } : {};
			const query = new PaginationQuery({ paging: { page, pageSize }, formValues });
			const resp = await apiClient.workflowService.ListWorkflowDefinition(
				query.toRawParams() as never,
			);
			rows = (resp.items ?? []) as Row[];
			total = Number(resp.total ?? 0);
		} catch (error) {
			console.error('[Workflow] list failed:', error);
			loadError = getErrorMsg(error);
			toast.error(loadError);
		} finally {
			loading = false;
		}
	}

	function selectTab(tab: TabKey): void {
		activeTab = tab;
		if (tab === 'DEFINITIONS') {
			void loadDefinitions();
		} else {
			taskPage = 1;
			void loadTasks();
		}
	}

	function openAudit(taskId: unknown): void {
		auditTaskId = String(taskId);
		auditComment = '';
		auditTarget = '';
		auditOpen = true;
	}

	async function submitAudit(action: workflowservicev1_AuditAction): Promise<void> {
		if (!auditTaskId || auditing) return;
		auditing = true;
		try {
			const target = auditTarget.trim() ? Number(auditTarget.trim()) : undefined;
			const targetValid = target !== undefined && Number.isFinite(target) && target > 0;
			await apiClient.workflowService.AuditTask({
				taskId: auditTaskId,
				action,
				comment: auditComment,
				forwardTo: action === 'FORWARD' && targetValid ? target : undefined,
				additionalApprover:
					action === 'ADD_APPROVER' && targetValid ? target : undefined,
			});
			toast.success(tw('auditDone'));
			auditOpen = false;
			await loadTasks();
		} catch (error) {
			console.error('[Workflow] audit task failed:', error);
			toast.error(getErrorMsg(error) || tw('auditFailed'));
		} finally {
			auditing = false;
		}
	}

	async function openDetail(row: Row): Promise<void> {
		const taskId = row.taskId ? String(row.taskId) : '';
		const instanceId = row.instanceId ? String(row.instanceId) : '';
		detailOpen = true;
		detail = null;
		detailFailed = false;
		detailLoading = true;
		detailLabel = taskId ? `#${taskId}` : `#${instanceId}`;
		try {
			detail = await apiClient.workflowService.GetTask(
				(taskId ? { id: taskId } : { instance_id: instanceId }) as never,
			);
		} catch (error) {
			console.error('[Workflow] load task detail failed:', error);
			detailFailed = true;
			toast.error(getErrorMsg(error) || tw('detailFailed'));
		} finally {
			detailLoading = false;
		}
	}

	function openSubmitApply(): void {
		submitCode = '';
		submitVersion = '';
		submitFormData = '';
		submitOpen = true;
	}

	async function handleApply(): Promise<void> {
		if (submitting) return;
		if (!submitCode.trim()) {
			toast.error(tw('codeRequired'));
			return;
		}
		if (!submitFormData.trim()) {
			toast.error(tw('formRequired'));
			return;
		}
		submitting = true;
		try {
			const version = submitVersion.trim() ? Number(submitVersion.trim()) : undefined;
			await apiClient.workflowService.SubmitApply({
				code: submitCode.trim(),
				version: version !== undefined && Number.isFinite(version) ? version : undefined,
				formData: submitFormData.trim(),
			});
			toast.success(tw('submitted'));
			submitOpen = false;
			activeTab = 'SUBMITTED';
			taskPage = 1;
			await loadTasks();
		} catch (error) {
			console.error('[Workflow] submit apply failed:', error);
			toast.error(getErrorMsg(error) || tw('submitFailed'));
		} finally {
			submitting = false;
		}
	}

	function openCreateDefinition(): void {
		createDefCode = '';
		createDefRemark = '';
		createDefOpen = true;
	}

	async function handleCreateDefinition(): Promise<void> {
		if (creatingDef) return;
		if (!createDefCode.trim()) {
			toast.error(tw('codeRequired'));
			return;
		}
		creatingDef = true;
		try {
			await apiClient.workflowService.CreateWorkflowDefinition({
				data: {
					code: createDefCode.trim(),
					remark: createDefRemark,
					nodeConfig: '',
					formSchema: '[]',
				},
			} as never);
			toast.success(tw('created'));
			createDefOpen = false;
			await loadDefinitions();
		} catch (error) {
			console.error('[Workflow] create definition failed:', error);
			toast.error(getErrorMsg(error) || tw('saveFailed'));
		} finally {
			creatingDef = false;
		}
	}

	async function toggleDefinitionStatus(row: Row, enable: boolean): Promise<void> {
		if (!row.id) return;
		try {
			await apiClient.workflowService.UpdateWorkflowDefinition({
				id: String(row.id),
				data: { definitionStatus: enable ? 'ENABLED' : 'DISABLED' },
				updateMask: makeUpdateMask(['definitionStatus']),
			} as never);
			toast.success(tw(enable ? 'published' : 'disabled'));
			await loadDefinitions();
		} catch (error) {
			console.error('[Workflow] toggle definition status failed:', error);
			toast.error(getErrorMsg(error) || tw(enable ? 'publishFailed' : 'saveFailed'));
		}
	}

	function initialDoc(def: Row): DesignerDocument {
		const cfg = def.nodeConfig as string | undefined;
		if (cfg) {
			try {
				return JSON.parse(cfg) as DesignerDocument;
			} catch (error) {
				console.error('[Workflow] invalid nodeConfig, fallback to empty tree:', error);
			}
		}
		const code = String(def.code ?? 'draft');
		return treeToDocument(emptyTree(code, code));
	}

	function openDesigner(def: Row): void {
		designing = def;
		designerDoc = initialDoc(def);
		islandApi = null;
		designerOpen = true;
	}

	async function saveDesigner(): Promise<void> {
		if (!designing || saving) return;
		saving = true;
		try {
			const instance = islandApi?.getInstance() as
				| { getDocument?: (key?: string) => Promise<unknown> }
				| undefined;
			let docOut: unknown = designerDoc;
			if (instance?.getDocument) {
				docOut = await instance.getDocument(String(designing.code ?? ''));
			}
			await apiClient.workflowService.UpdateWorkflowDefinition({
				id: String(designing.id ?? ''),
				data: { nodeConfig: JSON.stringify(docOut) },
				updateMask: makeUpdateMask(['nodeConfig']),
			} as never);
			toast.success(tw('saved'));
			designerOpen = false;
			designing = null;
			await loadDefinitions();
		} catch (error) {
			console.error('[Workflow] save design failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			saving = false;
		}
	}

	onMount(() => {
		void loadTasks();
	});
</script>

	{#snippet defActions(row: Row)}
		<div class="flex justify-end gap-1">
			{#if row.definitionStatus === 'DRAFT'}
				<Button variant="ghost" size="sm" onclick={() => openDesigner(row)}>
					<AppIcon name="workflow" size={14} />
					{tw('design')}
				</Button>
				<Button variant="outline" size="sm" onclick={() => toggleDefinitionStatus(row, true)}>
					<AppIcon name="check-check" size={14} />
					{tw('publish')}
				</Button>
			{:else if row.definitionStatus === 'ENABLED'}
				<Button variant="outline" size="sm" onclick={() => toggleDefinitionStatus(row, false)}>
					{tw('disable')}
				</Button>
			{/if}
		</div>
	{/snippet}

	{#snippet taskActions(row: Row)}
		<div class="flex justify-end gap-1">
			{#if activeTab === 'PENDING' && row.taskId}
				<Button size="sm" onclick={() => openAudit(row.taskId)}>
					<AppIcon name="check-check" size={14} />
					{tw('audit')}
				</Button>
			{/if}
			{#if row.taskId || row.instanceId}
				<Button variant="ghost" size="icon-sm" aria-label={tw('detailTitle')} onclick={() => openDetail(row)}>
					<AppIcon name="eye" size={14} />
				</Button>
			{/if}
		</div>
	{/snippet}

<div class="flex flex-col gap-4">
	<h1 class="text-lg font-semibold tracking-tight text-gowind-primary">{t('routes.workflow.approvalCenter')}</h1>
	<div class="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card p-1.5 shadow-card">
		<div class="flex flex-wrap gap-1">
			{#each tabs as tab (tab.key)}
				<button
					type="button"
					class="rounded-md px-3 py-1.5 text-sm transition-colors {activeTab === tab.key
						? 'bg-primary text-primary-foreground'
						: 'text-gowind-secondary hover:bg-muted'}"
					onclick={() => selectTab(tab.key)}
				>
					{tw(tab.label)}
				</button>
			{/each}
		</div>
		<Button size="sm" onclick={openSubmitApply}>
			<AppIcon name="send" size={14} />
			{tw('submitApply')}
		</Button>
	</div>

	{#if activeTab === 'DEFINITIONS'}
		<div class="flex items-center justify-between gap-2">
			<h2 class="text-base font-semibold tracking-tight text-gowind-primary">{tw('tabDefinitions')}</h2>
			<div title={platformScope ? tw('platformScopeHint') : undefined}>
				<Button size="sm" onclick={openCreateDefinition} disabled={platformScope}>
					<AppIcon name="plus" size={14} />
					{tw('newDefinition')}
				</Button>
			</div>
		</div>
		<div class="rounded-xl border bg-card p-5 shadow-card">
			<SearchForm
				fields={[{ name: 'code', label: tf('code') }]}
				bind:values={searchValues}
				{loading}
				onSearch={() => {
					page = 1;
					void loadDefinitions();
				}}
				onReset={() => {
					searchValues = { code: '' };
					page = 1;
					void loadDefinitions();
				}}
			/>
		</div>

		<ListTable
			columns={defColumns}
			rows={rows}
			{loading}
			error={loadError}
			onRetry={() => void loadDefinitions()}
			{total}
			{page}
			{pageSize}
			onPageChange={(next) => {
				page = next;
				void loadDefinitions();
			}}
			onPageSizeChange={(next) => {
				pageSize = next;
				page = 1;
				void loadDefinitions();
			}}
			actions={defActions}
		/>

	{:else}
		<h2 class="text-base font-semibold tracking-tight text-gowind-primary">
			{activeTab === 'PENDING'
				? tw('listPendingHeader')
				: activeTab === 'DONE'
					? tw('listDoneHeader')
					: tw('listSubmittedHeader')}
		</h2>

		<ListTable
			columns={taskColumns}
			rows={taskRows}
			loading={taskLoading}
			error={taskError}
			onRetry={() => void loadTasks()}
			total={taskTotal}
			page={taskPage}
			pageSize={taskPageSize}
			onPageChange={(next) => {
				taskPage = next;
				void loadTasks();
			}}
			onPageSizeChange={(next) => {
				taskPageSize = next;
				taskPage = 1;
				void loadTasks();
			}}
			actions={taskActions}
		/>

	{/if}

	{#if auditOpen}
		<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3">
			<div
				role="dialog"
				aria-modal="true"
				class="w-full max-w-lg rounded-xl border bg-card p-5 shadow-lg"
			>
				<div class="mb-4 text-base font-semibold text-gowind-primary">
					{tw('auditTitle')} #{auditTaskId}
				</div>
				<div class="flex flex-col gap-3">
					<label class="flex flex-col gap-1.5 text-sm">
						<span class="text-xs text-gowind-secondary">{tw('comment')}</span>
						<textarea
							class="min-h-20 rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
							bind:value={auditComment}
							disabled={auditing}
						></textarea>
					</label>
					<label class="flex flex-col gap-1.5 text-sm">
						<span class="text-xs text-gowind-secondary">{tw('forwardTo')}</span>
						<input
							class="h-8 rounded-md border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
							type="number"
							min="1"
							bind:value={auditTarget}
							disabled={auditing}
						/>
					</label>
				</div>
				<div class="mt-5 flex flex-wrap justify-end gap-2">
					<Button variant="outline" onclick={() => (auditOpen = false)} disabled={auditing}>
						{tc('actions.cancel')}
					</Button>
					<Button
						variant="outline"
						onclick={() => submitAudit('FORWARD')}
						disabled={auditing}
					>
						{tw('forward')}
					</Button>
					<Button
						variant="outline"
						onclick={() => submitAudit('ADD_APPROVER')}
						disabled={auditing}
					>
						{tw('addApprover')}
					</Button>
					<Button
						variant="destructive"
						onclick={() => submitAudit('REJECT')}
						disabled={auditing}
					>
						{tw('reject')}
					</Button>
					<Button onclick={() => submitAudit('APPROVE')} disabled={auditing}>
						{tw('approve')}
					</Button>
				</div>
			</div>
		</div>
	{/if}

	{#if detailOpen}
		<div class="fixed inset-0 z-50 flex justify-end bg-black/40">
			<div
				role="dialog"
				aria-modal="true"
				class="flex h-full w-[520px] max-w-[95vw] flex-col border-l border-border bg-popover text-popover-foreground shadow-lg"
			>
				<div class="flex items-center justify-between border-b px-4 py-3">
					<div class="text-sm font-semibold text-gowind-primary">
						{tw('detailTitle')} {detailLabel}
					</div>
					<button
						type="button"
						class="rounded-md p-1 text-gowind-secondary hover:bg-muted"
						aria-label={tc('actions.close')}
						onclick={() => (detailOpen = false)}
					>
						<AppIcon name="x" size={16} />
					</button>
				</div>
				<div class="flex-1 overflow-y-auto px-4 py-3 text-sm">
					{#if detailLoading}
						<div class="text-gowind-secondary">{tc('crud.loading')}</div>
					{:else if detailFailed}
						<div class="text-destructive">{tw('detailFailed')}</div>
					{:else if detail}
						{#if detail.task}
							<p class="mb-3 text-xs text-gowind-secondary">
								{tw('colTaskId')}: #{detail.task.id ?? ''} · {tw('assignee')}: #{detail
									.task.assigneeUserId ?? ''}
							</p>
						{/if}
						<h3 class="mb-1 text-xs font-medium text-gowind-secondary">{tw('detailForm')}</h3>
						<pre
							class="mb-4 overflow-x-auto rounded-md bg-muted p-3 text-xs whitespace-pre-wrap break-all">{detail.formData || '-'}</pre>
						<h3 class="mb-2 text-xs font-medium text-gowind-secondary">{tw('detailLogs')}</h3>
						<div class="flex flex-col gap-2">
							{#each detail.logs ?? [] as log, index (`${log.id ?? ''}#${index}`)}
								<div class="rounded-md border px-3 py-2 text-xs">
									<div class="text-gowind-regular">
										#{log.id ?? ''} {log.logAction ?? ''} {log.comment ?? ''}
									</div>
									<div class="mt-1 text-gowind-secondary">{formatTime(log.createdAt)}</div>
								</div>
							{:else}
								<div class="text-xs text-gowind-secondary">{tc('crud.noData')}</div>
							{/each}
						</div>
					{/if}
				</div>
			</div>
		</div>
	{/if}

	{#if submitOpen}
		<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3">
			<div
				role="dialog"
				aria-modal="true"
				class="w-full max-w-lg rounded-xl border bg-card p-5 shadow-lg"
			>
				<div class="mb-4 text-base font-semibold text-gowind-primary">{tw('submitTitle')}</div>
				<div class="flex flex-col gap-3">
					<label class="flex flex-col gap-1.5 text-sm">
						<span class="text-xs text-gowind-secondary">{tw('code')}</span>
						<input
							class="h-8 rounded-md border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
							placeholder="approval-demo"
							bind:value={submitCode}
							disabled={submitting}
						/>
					</label>
					<label class="flex flex-col gap-1.5 text-sm">
						<span class="text-xs text-gowind-secondary">{tw('version')}</span>
						<input
							class="h-8 rounded-md border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
							type="number"
							min="1"
							bind:value={submitVersion}
							disabled={submitting}
						/>
					</label>
					<label class="flex flex-col gap-1.5 text-sm">
						<span class="text-xs text-gowind-secondary">{tw('formData')}</span>
						<textarea
							class="min-h-32 rounded-md border border-input bg-background px-3 py-2 font-mono text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
							placeholder={'{"days": 1, "reason": "..."}'}
							bind:value={submitFormData}
							disabled={submitting}
						></textarea>
					</label>
				</div>
				<div class="mt-5 flex justify-end gap-2">
					<Button variant="outline" onclick={() => (submitOpen = false)} disabled={submitting}>
						{tc('actions.cancel')}
					</Button>
					<Button onclick={handleApply} disabled={submitting}>{tw('submit')}</Button>
				</div>
			</div>
		</div>
	{/if}

	{#if createDefOpen}
		<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3">
			<div
				role="dialog"
				aria-modal="true"
				class="w-full max-w-lg rounded-xl border bg-card p-5 shadow-lg"
			>
				<div class="mb-4 text-base font-semibold text-gowind-primary">{tw('newDefinition')}</div>
				<div class="flex flex-col gap-3">
					<label class="flex flex-col gap-1.5 text-sm">
						<span class="text-xs text-gowind-secondary">{tw('code')}</span>
						<input
							class="h-8 rounded-md border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
							placeholder="approval-demo"
							bind:value={createDefCode}
							disabled={creatingDef}
						/>
					</label>
					<label class="flex flex-col gap-1.5 text-sm">
						<span class="text-xs text-gowind-secondary">{tw('colRemark')}</span>
						<input
							class="h-8 rounded-md border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
							placeholder={tw('remarkPlaceholder')}
							bind:value={createDefRemark}
							disabled={creatingDef}
						/>
					</label>
				</div>
				<div class="mt-5 flex justify-end gap-2">
					<Button variant="outline" onclick={() => (createDefOpen = false)} disabled={creatingDef}>
						{tc('actions.cancel')}
					</Button>
					<Button onclick={handleCreateDefinition} disabled={creatingDef}>
						{tc('actions.save')}
					</Button>
				</div>
			</div>
		</div>
	{/if}

	{#if designerOpen && designing}
		<div class="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3">
			<div class="flex h-[92vh] w-[92vw] flex-col overflow-hidden rounded-xl border bg-card shadow-lg">
				<div class="flex items-center justify-between border-b px-4 py-3">
					<div class="text-sm font-semibold text-gowind-primary">
						{tw('designerTitle')} · {String(designing.code ?? '')} v{String(designing.version ?? '?')}
					</div>
					<button
						type="button"
						class="rounded-md p-1 text-gowind-secondary hover:bg-muted"
						aria-label={tc('actions.close')}
						onclick={() => (designerOpen = false)}
					>
						<AppIcon name="x" size={16} />
					</button>
				</div>
				<div class="min-h-0 flex-1 bg-background p-2">
					{#key designing.id}
						<VueIsland
							loader={loadFlowDesigner}
							props={{ document: designerDoc, height: '100%' }}
							onready={(api) => (islandApi = api)}
							class="h-full w-full"
						/>
					{/key}
				</div>
				<div class="flex justify-end gap-2 border-t px-4 py-3">
					<Button variant="outline" onclick={() => (designerOpen = false)} disabled={saving}>
						{tc('actions.cancel')}
					</Button>
					<Button onclick={saveDesigner} disabled={saving}>{tc('actions.save')}</Button>
				</div>
			</div>
		</div>
	{/if}
</div>

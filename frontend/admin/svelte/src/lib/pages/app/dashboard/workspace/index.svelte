<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { PaginationQuery, formatDateTime } from '@go-wind/admin-core';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import { apiClient } from '#api/client.js';
	import { auth } from '#lib/core/auth.svelte.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { preferences } from '#lib/core/preferences.svelte.js';

	interface RecipientRow {
		id?: string;
		title?: string;
		status?: string;
		createdAt?: string;
	}
	interface SessionRow {
		jti?: string;
		clientType?: string;
		current?: boolean;
		ipAddress?: string;
		loginAt?: string;
	}

	const tw = (key: string) => t(`pages.dashboard.workspace.${key}`);

	const userId = $derived(auth.userInfo?.id);
	const displayName = $derived(
		auth.userInfo?.nickname || auth.userInfo?.realname || auth.userInfo?.username || '',
	);

	let unreadCount = $state(0);
	let inboxItems = $state<RecipientRow[]>([]);
	let inboxLoading = $state(true);
	let inboxError = $state<unknown>(null);
	let sessionItems = $state<SessionRow[]>([]);
	let sessionLoading = $state(true);
	let sessionError = $state<unknown>(null);

	const greeting = $derived.by(() => {
		const hour = new Date().getHours();
		if (hour < 6) {
			return displayName
				? t('pages.dashboard.workspace.greeting.nightWith', { name: displayName })
				: t('pages.dashboard.workspace.greeting.night');
		}
		if (hour < 12) {
			return displayName
				? t('pages.dashboard.workspace.greeting.morningWith', { name: displayName })
				: t('pages.dashboard.workspace.greeting.morning');
		}
		if (hour < 18) {
			return displayName
				? t('pages.dashboard.workspace.greeting.afternoonWith', { name: displayName })
				: t('pages.dashboard.workspace.greeting.afternoon');
		}
		return displayName
			? t('pages.dashboard.workspace.greeting.eveningWith', { name: displayName })
			: t('pages.dashboard.workspace.greeting.evening');
	});

	const todayText = $derived.by(() => {
		const date = new Intl.DateTimeFormat(preferences.locale, {
			year: 'numeric',
			month: 'long',
			day: 'numeric',
			weekday: 'long',
		}).format(new Date());
		return t('pages.dashboard.workspace.today', { date });
	});

	const quickLinks = [
		{ path: '/opm/users', label: 'routes.opm.user', icon: 'user' },
		{ path: '/permission/roles', label: 'routes.permission.role', icon: 'shield-user' },
		{ path: '/permission/menus', label: 'routes.permission.menu', icon: 'square-menu' },
		{ path: '/system/dict', label: 'routes.system.dict', icon: 'library-big' },
		{ path: '/system/tasks', label: 'routes.system.task', icon: 'list-todo' },
		{ path: '/system/files', label: 'routes.system.file', icon: 'file-search' },
		{
			path: '/system/online-sessions',
			label: 'routes.system.onlineSessions',
			icon: 'monitor',
		},
		{ path: '/log/login-audit-logs', label: 'routes.log.loginAuditLog', icon: 'logs' },
	];

	function dateText(value: unknown): string {
		if (!value) return '-';
		try {
			return formatDateTime(value as string | number | Date);
		} catch (error) {
			console.warn('[Workspace] format date failed:', error);
			return String(value);
		}
	}

	function sessionClientLabel(clientType?: string): string {
		return clientType === 'app'
			? t('pages.online_session.clientApp')
			: t('pages.online_session.clientAdmin');
	}

	async function loadInbox(): Promise<void> {
		if (!userId) {
			inboxLoading = false;
			return;
		}
		inboxLoading = true;
		inboxError = null;
		try {
			const countQuery = new PaginationQuery({
				paging: { page: 1, pageSize: 1 },
				formValues: { recipient_user_id: String(userId), status: 'RECEIVED' },
			});
			const listQuery = new PaginationQuery({
				paging: { page: 1, pageSize: 7 },
				formValues: { recipient_user_id: String(userId) },
			});
			const [countResp, listResp] = await Promise.all([
				apiClient.internalMessageRecipientService.ListUserInbox(countQuery.toRawParams() as never),
				apiClient.internalMessageRecipientService.ListUserInbox(listQuery.toRawParams() as never),
			]);
			unreadCount = Number(countResp.total ?? 0);
			inboxItems = (listResp.items ?? []) as RecipientRow[];
		} catch (loadError) {
			inboxError = loadError;
			console.error('[Workspace] load inbox failed:', loadError);
		} finally {
			inboxLoading = false;
		}
	}

	async function loadSessions(): Promise<void> {
		sessionLoading = true;
		sessionError = null;
		try {
			const resp = await apiClient.onlineSessionService.ListMyOnlineSession({} as never);
			sessionItems = (resp.items ?? []) as SessionRow[];
		} catch (loadError) {
			sessionError = loadError;
			console.error('[Workspace] load sessions failed:', loadError);
		} finally {
			sessionLoading = false;
		}
	}

	onMount(() => {
		void loadInbox();
		void loadSessions();
	});
</script>

<div class="flex flex-col gap-4">
	<section
		class="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card px-5 py-5 shadow-card md:px-6"
		aria-labelledby="workspace-greeting"
	>
		<div class="flex min-w-0 flex-[1_1_260px] items-center gap-4">
			{#if auth.userInfo?.avatar}
				<img
					src={auth.userInfo.avatar}
					alt=""
					width="52"
					height="52"
					class="size-[52px] shrink-0 rounded-full object-cover"
				/>
			{:else}
				<span
					class="flex size-[52px] shrink-0 items-center justify-center rounded-full bg-primary/10 text-[color:var(--gowind-primary-text)]"
					aria-hidden="true"
				>
					<AppIcon name="user" size={22} />
				</span>
			{/if}
			<div class="min-w-0 flex-1">
				<h1 id="workspace-greeting" class="truncate text-xl font-semibold tracking-tight text-gowind-primary">
					{greeting}
				</h1>
				<p class="mt-1 text-sm text-gowind-secondary">{todayText}</p>
			</div>
		</div>
		<div class="flex shrink-0 items-center gap-5 sm:gap-6">
			<button
				type="button"
				class="rounded-lg text-right transition-colors duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
				onclick={() => goto('/inbox')}
			>
				<span class="block text-xs text-gowind-secondary">
					{tw('myMessages.title')}
				</span>
				<span
					class="block text-[22px] leading-tight font-semibold tabular-nums {unreadCount > 0
						? 'text-[color:var(--gowind-primary-text)]'
						: 'text-gowind-primary'}"
				>
					{unreadCount}
				</span>
			</button>
			<span class="h-8 w-px bg-border" aria-hidden="true"></span>
			<button
				type="button"
				class="rounded-lg text-right transition-colors duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
				onclick={() => goto('/system/online-sessions')}
			>
				<span class="block text-xs text-gowind-secondary">
					{tw('mySessions.title')}
				</span>
				<span class="block text-[22px] leading-tight font-semibold text-gowind-primary tabular-nums">
					{sessionItems.length}
				</span>
			</button>
		</div>
	</section>

	<section
		class="rounded-xl border border-border bg-card px-4 py-4 shadow-card md:px-5 md:py-5"
		aria-labelledby="quick-access-heading"
	>
		<h2 id="quick-access-heading" class="text-sm font-semibold text-gowind-primary">
			{tw('quickAccess.title')}
		</h2>
		<div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
			{#each quickLinks as link (link.path)}
				<button
					type="button"
					class="group flex min-h-14 w-full items-center gap-3 rounded-lg border border-border bg-primary/[0.035] px-3.5 py-3 text-left transition-colors duration-150 ease-out hover:border-primary/30 hover:bg-primary/[0.08] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
					onclick={() => goto(link.path)}
				>
					<span
						class="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-[color:var(--gowind-primary-text)]"
						aria-hidden="true"
					>
						<AppIcon name={link.icon} size={18} />
					</span>
					<span class="min-w-0 flex-1 truncate text-sm text-gowind-primary">
						{t(link.label)}
					</span>
					<AppIcon
						name="chevron-right"
						size={13}
						class="shrink-0 text-gowind-secondary transition-transform duration-150 ease-out group-hover:translate-x-0.5 motion-reduce:transition-none"
					/>
				</button>
			{/each}
		</div>
	</section>

	<div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
		<section
			class="flex w-full flex-col rounded-xl border border-border bg-card shadow-card lg:min-h-[360px]"
			aria-labelledby="workspace-messages-heading"
		>
			<div class="flex items-center justify-between gap-2 border-b border-border px-4 py-3 md:px-5">
				<h2 id="workspace-messages-heading" class="text-sm font-semibold text-gowind-primary">
					{tw('myMessages.title')}
				</h2>
				<button
					type="button"
					class="inline-flex items-center gap-1 rounded-md px-1 text-xs font-medium text-[color:var(--gowind-primary-text)] transition-colors duration-150 ease-out hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
					onclick={() => goto('/inbox')}
				>
					{tw('myMessages.viewAll')}{unreadCount > 0 ? ` (${unreadCount})` : ''}
					<AppIcon name="chevron-right" size={12} />
				</button>
			</div>
			<div class="min-h-0 flex-1 px-2 py-2 md:px-4">
				{#if inboxLoading}
					<div class="flex flex-col gap-2.5 px-2 py-2" role="status" aria-busy="true">
						<span class="sr-only">{t('crud.loadingTitle', undefined, { ns: 'common' })}</span>
						{#each [0, 1, 2, 3, 4] as index (index)}
							<span class="block h-4 rounded bg-muted {index === 4 ? 'w-2/3' : 'w-full'}" aria-hidden="true"></span>
						{/each}
					</div>
				{:else if inboxError}
					<div class="flex min-h-48 flex-col items-center justify-center gap-2 px-4 text-center" role="alert">
						<AppIcon name="triangle-alert" size={22} class="text-[color:var(--gowind-danger-text)]" />
						<p class="text-xs text-gowind-secondary">{getErrorMsg(inboxError)}</p>
						<Button variant="outline" size="sm" onclick={loadInbox}>
							{t('crud.retry', undefined, { ns: 'common' })}
						</Button>
					</div>
				{:else if inboxItems.length === 0}
					<div class="flex min-h-48 flex-col items-center justify-center gap-1.5 px-4 text-center">
						<AppIcon name="bell" size={22} class="text-gowind-secondary" />
						<p class="text-xs text-gowind-secondary">{tw('myMessages.empty')}</p>
					</div>
				{:else}
					<div>
						{#each inboxItems as item, index (item.id ?? index)}
							<button
								type="button"
								class="flex w-full items-center gap-2 px-1 py-2 text-left transition-colors duration-150 ease-out hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none {index <
								inboxItems.length - 1
									? 'border-b border-border'
									: ''}"
								onclick={() => goto('/inbox')}
							>
								<span
									class="size-1.5 shrink-0 rounded-full {item.status === 'RECEIVED'
										? 'bg-primary'
										: 'bg-transparent'}"
									aria-hidden="true"
								></span>
								<span
									class="min-w-0 flex-1 truncate text-[13px] text-gowind-primary {item.status ===
									'RECEIVED'
										? 'font-semibold'
										: ''}"
								>
									{item.title || '-'}
								</span>
								<span class="shrink-0 text-xs text-gowind-secondary">
									{dateText(item.createdAt)}
								</span>
							</button>
						{/each}
					</div>
				{/if}
			</div>
		</section>

		<section
			class="flex w-full flex-col rounded-xl border border-border bg-card shadow-card lg:min-h-[360px]"
			aria-labelledby="workspace-sessions-heading"
		>
			<div class="flex items-center justify-between gap-2 border-b border-border px-4 py-3 md:px-5">
				<h2 id="workspace-sessions-heading" class="text-sm font-semibold text-gowind-primary">
					{tw('mySessions.title')}
				</h2>
				<button
					type="button"
					class="inline-flex items-center gap-1 rounded-md px-1 text-xs font-medium text-[color:var(--gowind-primary-text)] transition-colors duration-150 ease-out hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
					onclick={() => goto('/system/online-sessions')}
				>
					{tw('mySessions.manage')}
					<AppIcon name="chevron-right" size={12} />
				</button>
			</div>
			<div class="min-h-0 flex-1 px-2 py-2 md:px-4">
				{#if sessionLoading}
					<div class="flex flex-col gap-2.5 px-2 py-2" role="status" aria-busy="true">
						<span class="sr-only">{t('crud.loadingTitle', undefined, { ns: 'common' })}</span>
						{#each [0, 1, 2, 3, 4] as index (index)}
							<span class="block h-4 rounded bg-muted {index === 4 ? 'w-2/3' : 'w-full'}" aria-hidden="true"></span>
						{/each}
					</div>
				{:else if sessionError}
					<div class="flex min-h-48 flex-col items-center justify-center gap-2 px-4 text-center" role="alert">
						<AppIcon name="triangle-alert" size={22} class="text-[color:var(--gowind-danger-text)]" />
						<p class="text-xs text-gowind-secondary">{getErrorMsg(sessionError)}</p>
						<Button variant="outline" size="sm" onclick={loadSessions}>
							{t('crud.retry', undefined, { ns: 'common' })}
						</Button>
					</div>
				{:else if sessionItems.length === 0}
					<div class="flex min-h-48 flex-col items-center justify-center gap-1.5 px-4 text-center">
						<AppIcon name="monitor" size={22} class="text-gowind-secondary" />
						<p class="text-xs text-gowind-secondary">{tw('mySessions.empty')}</p>
					</div>
				{:else}
					<div>
						{#each sessionItems as item, index (item.jti ?? index)}
							<div
								class="flex items-center gap-2 px-1 py-2 {index < sessionItems.length - 1
									? 'border-b border-border'
									: ''}"
							>
								<div class="flex min-w-0 flex-1 items-center gap-2">
									<span
										class="inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 text-[11px] font-medium {item.clientType ===
										'app'
											? 'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300'
											: 'border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300'}"
									>
										{sessionClientLabel(item.clientType)}
									</span>
									{#if item.current}
										<span class="inline-flex shrink-0 items-center rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
											{t('pages.online_session.currentSession')}
										</span>
									{/if}
									<span class="min-w-0 truncate text-[13px] text-gowind-primary">
										{item.ipAddress || '-'}
									</span>
								</div>
								<span class="shrink-0 text-xs text-gowind-secondary">
									{dateText(item.loginAt)}
								</span>
							</div>
						{/each}
					</div>
				{/if}
			</div>
		</section>
	</div>
</div>

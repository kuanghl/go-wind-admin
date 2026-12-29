<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import { apiClient } from '#api/client.js';
	import { createQuery } from '#api/query.svelte.js';
	import { auth } from '#lib/core/auth.svelte.js';
	import { t } from '#lib/core/i18n.svelte.js';

	interface Overview {
		userCount?: number;
		roleCount?: number;
		todayLoginCount?: number;
		todayOperationCount?: number;
	}

	const overviewQuery = createQuery<Overview>(
		() => apiClient.dashboardService.GetOverview({} as never) as Promise<Overview>,
		{ key: 'dashboard:overview' },
	);
	const overview = $derived(overviewQuery.data);
	const loading = $derived(overviewQuery.loading);

	const displayName = $derived(
		auth.userInfo?.nickname || auth.userInfo?.realname || auth.userInfo?.username || '',
	);

	const quickLinks = [
		{ path: '/opm/positions', label: 'routes.opm.position', icon: 'briefcase' },
		{ path: '/opm/users', label: 'routes.opm.user', icon: 'users' },
		{ path: '/permission/roles', label: 'routes.permission.role', icon: 'shield-user' },
		{ path: '/profile', label: 'routes.profile.settings', icon: 'user-pen' },
	];

	const stats = $derived([
		{ key: 'userCount', value: overview?.userCount },
		{ key: 'roleCount', value: overview?.roleCount },
		{ key: 'todayLoginCount', value: overview?.todayLoginCount },
		{ key: 'todayOperationCount', value: overview?.todayOperationCount },
	]);

	onMount(() => {
		if (!overviewQuery.data) void overviewQuery.refresh();
	});
</script>

<div class="flex flex-col gap-4">
	<div class="rounded-xl border bg-card p-5 shadow-card">
		<h2 class="text-base font-semibold text-gowind-primary">
			{t('routes.dashboard.workspace')}{#if displayName} · {displayName}{/if}
		</h2>
		<p class="mt-1 text-sm text-gowind-secondary">
			{t('pages.dashboard.workspace.quickAccess.subtitle')}
		</p>
		<div class="mt-4 flex flex-wrap gap-2">
			{#each quickLinks as link (link.path)}
				<Button variant="outline" onclick={() => goto(link.path)}>
					<AppIcon name={link.icon} size={15} />
					{t(link.label)}
				</Button>
			{/each}
		</div>
	</div>

	<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
		{#each stats as item (item.key)}
			<div class="rounded-xl border bg-card p-5 shadow-card">
				<div class="text-xs text-gowind-secondary">{t(`pages.dashboard.${item.key}`)}</div>
				<div class="mt-2 text-xl font-semibold tabular-nums text-gowind-primary">
					{loading ? '…' : (item.value ?? '—')}
				</div>
			</div>
		{/each}
	</div>
</div>

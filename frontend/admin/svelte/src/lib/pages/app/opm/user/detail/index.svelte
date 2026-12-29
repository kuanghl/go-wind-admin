<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { toast } from 'svelte-sonner';
	import type { identityservicev1_User } from '#api/generated/admin/service/v1/index.js';
	import { apiClient } from '#api/client.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { tf } from '#lib/core/field-label.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';

	let user = $state<identityservicev1_User | null>(null);
	let loading = $state(true);
	let error = $state<unknown>(null);

	const items = $derived([
		{ label: tf('username'), value: user?.username },
		{ label: tf('realname'), value: user?.realname },
		{ label: tf('nickname'), value: user?.nickname },
		{ label: tf('email'), value: user?.email },
		{ label: tf('mobile'), value: user?.mobile },
		{ label: tf('gender'), value: user?.gender },
		{ label: tf('status'), value: user?.status },
		{ label: tf('roleNames'), value: (user?.roleNames ?? user?.roles ?? []).join(', ') },
		{ label: tf('orgUnitNames'), value: (user?.orgUnitNames ?? []).join(', ') },
		{ label: tf('positionNames'), value: (user?.positionNames ?? []).join(', ') },
		{ label: tf('tenantName'), value: user?.tenantName },
		{ label: tf('lastLoginAt'), value: user?.lastLoginAt },
		{ label: tf('ipAddress'), value: user?.lastLoginIp },
		{ label: tf('createdAt'), value: user?.createdAt },
		{ label: tf('description'), value: user?.description },
	]);

	onMount(async () => {
		const match = /\/opm\/users\/detail\/([^/]+)/.exec(page.url.pathname);
		const id = match ? decodeURIComponent(match[1]) : '';
		if (!id) {
			loading = false;
			return;
		}
		try {
			user = (await apiClient.userService.Get({ id } as never)) as never;
		} catch (loadError) {
			error = loadError;
			console.error('[UserDetail] load failed:', loadError);
			toast.error(getErrorMsg(loadError));
		} finally {
			loading = false;
		}
	});
</script>

<div class="flex flex-col gap-4">
	<div class="flex items-center gap-2">
		<Button variant="outline" size="sm" onclick={() => goto('/opm/users')}>
			<AppIcon name="arrow-left" size={14} />
			{t('actions.back', undefined, { ns: 'common' })}
		</Button>
		<div class="text-sm font-semibold text-gowind-primary">{t('routes.opm.userDetail')}</div>
	</div>

	{#if loading}
		<div class="rounded-xl border bg-card p-8 text-center text-sm text-gowind-secondary shadow-card">
			{t('crud.loading', undefined, { ns: 'common' })}
		</div>
	{:else if error}
		<div class="rounded-xl border bg-card p-8 text-center text-sm text-destructive shadow-card">
			{getErrorMsg(error)}
		</div>
	{:else if user}
		<div class="grid gap-4 rounded-xl border bg-card p-5 shadow-card sm:grid-cols-2 lg:grid-cols-3">
			{#each items as item (item.label)}
				<div class="flex flex-col gap-0.5">
					<span class="text-xs text-gowind-secondary">{item.label}</span>
					<span class="text-sm text-gowind-regular">{item.value || '—'}</span>
				</div>
			{/each}
		</div>
	{:else}
		<div class="rounded-xl border bg-card p-8 text-center text-sm text-gowind-secondary shadow-card">
			{t('crud.noData', undefined, { ns: 'common' })}
		</div>
	{/if}
</div>

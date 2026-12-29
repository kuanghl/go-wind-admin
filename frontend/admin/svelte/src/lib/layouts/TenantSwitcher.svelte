<script lang="ts">
	import { onMount } from 'svelte';
	import { PaginationQuery } from '@go-wind/admin-core';
	import { apiClient } from '#api/client.js';
	import { auth } from '#lib/core/auth.svelte.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import {
		clearTenant,
		setImpersonateTenant,
		tenantState,
	} from '#lib/core/tenant.svelte.js';

	interface TenantOption {
		value: string;
		label: string;
	}

	let options = $state<TenantOption[]>([]);

	const isPlatformAdmin = $derived(
		auth.roles.includes('platform:admin') ||
			auth.roles.includes('sys:platform_admin') ||
			auth.permissions.includes('*:*:*'),
	);

	async function loadTenants(): Promise<void> {
		try {
			const query = new PaginationQuery({ paging: { page: 1, pageSize: 200 } });
			const resp = await apiClient.tenantService.List(query.toRawParams() as never);
			options = ((resp.items ?? []) as Array<{ id?: string; name?: string; code?: string }>).map(
				(item) => ({
					value: item.id != null ? String(item.id) : '',
					label: item.name || item.code || String(item.id),
				}),
			);
		} catch (error) {
			// 代租户切换为平台管理员辅助功能：失败不阻断页面，记录原始错误
			console.warn('[TenantSwitcher] load tenants failed:', error);
		}
	}

	const displayOptions = $derived.by<TenantOption[]>(() => {
		if (tenantState.tenantId && !options.some((item) => item.value === tenantState.tenantId)) {
			return [
				{ value: tenantState.tenantId, label: tenantState.tenantName || tenantState.tenantId },
				...options,
			];
		}
		return options;
	});

	function handleChange(value: string): void {
		if (value) {
			const picked = displayOptions.find((item) => item.value === value);
			setImpersonateTenant(value, picked?.label ?? '');
		} else {
			clearTenant();
		}
		// 整页重载：数据面、菜单/路由与查询缓存按新生效租户整体重建
		window.location.reload();
	}

	onMount(() => {
		if (isPlatformAdmin) void loadTenants();
	});
</script>

{#if isPlatformAdmin}
	<select
		class="h-7 max-w-[170px] rounded-md border bg-background px-2 text-xs outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 {tenantState.tenantId
			? 'border-warning text-foreground'
			: 'border-input text-gowind-secondary'}"
		value={tenantState.tenantId ?? ''}
		onchange={(event) => handleChange((event.currentTarget as HTMLSelectElement).value)}
		title={t('tenantSwitcher.selectTenant', undefined, { ns: 'common' })}
	>
		<option value="">{t('tenantSwitcher.allTenants', undefined, { ns: 'common' })}</option>
		{#each displayOptions as option (option.value)}
			<option value={option.value}>{option.label}</option>
		{/each}
	</select>
{/if}

<script lang="ts">
	import { onMount } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import StatusTag from '#lib/components/crud/StatusTag.svelte';
	import { apiClient } from '#api/client.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';

	interface EnrolledMethod {
		id?: string;
		method?: string;
		enabled?: boolean;
		display?: string;
	}

	let status = $state<{ enabled?: boolean; enrolled?: EnrolledMethod[] } | null>(null);
	let loading = $state(true);
	let busy = $state(false);

	let enrollOpen = $state(false);
	let operationId = $state('');
	let qrDataUri = $state('');
	let secret = $state('');
	let confirmCode = $state('');

	let unbindId = $state('');
	let unbindCode = $state('');

	const tc = (key: string) => t(key, undefined, { ns: 'common' });
	const enrolled = $derived(status?.enrolled ?? []);
	const totpList = $derived(enrolled.filter((item) => item.method === 'TOTP' && item.enabled));
	const hasTotp = $derived(totpList.length > 0);

	async function load(): Promise<void> {
		loading = true;
		try {
			status = (await apiClient.mfaService.GetMFAStatus({} as never)) as never;
		} catch (error) {
			console.error('[MFA] load status failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			loading = false;
		}
	}

	async function startEnroll(): Promise<void> {
		if (busy) return;
		busy = true;
		try {
			const resp = await apiClient.mfaService.StartEnrollMethod({ method: 'TOTP' } as never);
			const totp = resp.totp;
			if (!totp) {
				toast.error(tc('mfa.enrollStartFailed'));
				return;
			}
			operationId = resp.operationId ?? '';
			qrDataUri = totp.qrCodeDataUri ?? '';
			secret = totp.secret ?? '';
			confirmCode = '';
			enrollOpen = true;
		} catch (error) {
			console.error('[MFA] start enroll failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			busy = false;
		}
	}

	async function confirmEnroll(): Promise<void> {
		if (busy || !confirmCode.trim() || !operationId) return;
		busy = true;
		try {
			const resp = await apiClient.mfaService.ConfirmEnrollMethod({
				method: 'TOTP',
				operationId,
				totpCode: confirmCode.trim(),
			} as never);
			if ((resp as { success?: boolean }).success === false) {
				toast.error(tc('mfa.bindFailed'));
				return;
			}
			toast.success(tc('mfa.bindSuccess'));
			enrollOpen = false;
			qrDataUri = '';
			secret = '';
			operationId = '';
			confirmCode = '';
			await load();
		} catch (error) {
			console.error('[MFA] confirm enroll failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			busy = false;
		}
	}

	function askUnbind(credentialId: string): void {
		unbindId = credentialId;
		unbindCode = '';
	}

	async function confirmUnbind(): Promise<void> {
		if (busy || !unbindId) return;
		if (!unbindCode.trim()) {
			toast.error(tc('mfa.unbindCodeRequired'));
			return;
		}
		busy = true;
		try {
			await apiClient.mfaService.DisableMFA({
				credentialId: unbindId,
				method: 'TOTP',
				totpCode: unbindCode.trim(),
			} as never);
			toast.success(tc('mfa.unbindSuccess'));
			unbindId = '';
			unbindCode = '';
			await load();
		} catch (error) {
			console.error('[MFA] disable failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			busy = false;
		}
	}

	onMount(() => {
		void load();
	});
</script>

<div class="rounded-xl border bg-card p-5 shadow-card">
	<h2 class="text-sm font-semibold text-gowind-primary">{tc('mfa.title')}</h2>

	{#if loading}
		<div class="mt-4 text-sm text-gowind-secondary">{tc('crud.loading')}</div>
	{:else}
		<div class="mt-4 flex items-center gap-2 text-sm">
			<span class="text-gowind-secondary">{tc('mfa.device')}:</span>
			<StatusTag value={hasTotp ? 'ON' : 'OFF'} />
			<span class="text-gowind-regular">{hasTotp ? tc('mfa.bound') : tc('mfa.notBound')}</span>
		</div>

		{#if hasTotp}
			<div class="mt-4 flex flex-col gap-2">
				{#each totpList as item (item.id)}
					<div class="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
						<span class="text-gowind-regular">{tc('mfa.device')} #{item.id}</span>
						{#if unbindId === String(item.id)}
							<div class="flex items-center gap-2">
								<Input
									class="w-40"
									placeholder={tc('mfa.unbindCodePlaceholder')}
									bind:value={unbindCode}
								/>
								<Button variant="destructive" size="sm" onclick={confirmUnbind} disabled={busy}>
									{tc('mfa.unbind')}
								</Button>
								<Button variant="ghost" size="sm" onclick={() => (unbindId = '')}>
									{t('actions.cancel', undefined, { ns: 'common' })}
								</Button>
							</div>
						{:else}
							<Button variant="outline" size="sm" onclick={() => askUnbind(String(item.id))}>
								{tc('mfa.unbind')}
							</Button>
						{/if}
					</div>
				{/each}
			</div>
		{:else if !enrollOpen}
			<div class="mt-4 flex flex-wrap items-center justify-between gap-2">
				<span class="text-sm text-gowind-secondary">{tc('mfa.bindDesc')}</span>
				<Button size="sm" onclick={startEnroll} disabled={busy}>{tc('mfa.bindBtn')}</Button>
			</div>
		{/if}

		{#if enrollOpen}
			<div class="mt-4 flex flex-col gap-3 rounded-lg border p-4">
				<div class="flex flex-wrap items-start gap-4">
					{#if qrDataUri}
						<img src={qrDataUri} alt="MFA QR" class="size-40 rounded-md border bg-white p-1" />
					{/if}
					<div class="flex min-w-[200px] flex-1 flex-col gap-2">
						<div class="text-xs text-gowind-secondary">{tc('mfa.secretLabel')}</div>
						<code class="break-all rounded-md bg-muted px-2 py-1 text-xs">{secret}</code>
						<Input
							placeholder={tc('mfa.bindCodePlaceholder')}
							bind:value={confirmCode}
							onkeydown={(event) => {
								if (event.key === 'Enter') void confirmEnroll();
							}}
						/>
						<div class="flex gap-2">
							<Button size="sm" onclick={confirmEnroll} disabled={busy || !confirmCode.trim()}>
								{tc('mfa.bindConfirm')}
							</Button>
							<Button
								variant="outline"
								size="sm"
								onclick={() => {
									enrollOpen = false;
									qrDataUri = '';
									secret = '';
									confirmCode = '';
								}}
							>
								{t('actions.cancel', undefined, { ns: 'common' })}
							</Button>
						</div>
					</div>
				</div>
			</div>
		{/if}
	{/if}
</div>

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
	let enrollBackupCodes = $state<string[]>([]);

	let unbindId = $state('');
	let unbindCode = $state('');

	let backupRemaining = $state(0);
	let backupGeneratedAt = $state<string | undefined>(undefined);
	let regenerateOpen = $state(false);
	let regenerateCode = $state('');
	let newBackupCodes = $state<string[]>([]);

	const tc = (key: string) => t(key, undefined, { ns: 'common' });
	const enrolled = $derived(status?.enrolled ?? []);
	const totpList = $derived(enrolled.filter((item) => item.method === 'TOTP' && item.enabled));
	const hasTotp = $derived(totpList.length > 0);

	function formatTime(value?: string): string {
		if (!value) return '-';
		const date = new Date(value);
		return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString();
	}

	async function load(): Promise<void> {
		loading = true;
		try {
			status = (await apiClient.mfaService.GetMFAStatus({} as never)) as never;
			const backup = await apiClient.mfaService.ListBackupCodes({} as never);
			backupRemaining = backup.remaining ?? 0;
			backupGeneratedAt = backup.generatedAt;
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
			enrollBackupCodes = resp.backupCodes ?? [];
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
			enrollBackupCodes = [];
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

	async function regenerateBackupCodes(): Promise<void> {
		if (busy || !regenerateCode.trim()) {
			if (!regenerateCode.trim()) toast.error(tc('mfa.regenerateCodeRequired'));
			return;
		}
		busy = true;
		try {
			const resp = await apiClient.mfaService.GenerateBackupCodes({
				count: 8,
				totpCode: regenerateCode.trim(),
			} as never);
			newBackupCodes = resp.codes ?? [];
			regenerateOpen = false;
			regenerateCode = '';
			if (newBackupCodes.length === 0) {
				toast.error(tc('mfa.regenerateFailed'));
			} else {
				toast.success(tc('mfa.regenerateSuccess'));
			}
			await load();
		} catch (error) {
			console.error('[MFA] regenerate backup codes failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			busy = false;
		}
	}

	async function copyCodes(codes: string[]): Promise<void> {
		try {
			await navigator.clipboard.writeText(codes.join('\n'));
			toast.success(tc('mfa.backupCodesCopied'));
		} catch (error) {
			console.error('[MFA] copy backup codes failed:', error);
			toast.error(tc('mfa.backupCodesCopyFailed'));
		}
	}

	function downloadCodes(codes: string[]): void {
		const blob = new Blob([`${codes.join('\n')}\n`], { type: 'text/plain;charset=utf-8' });
		const url = URL.createObjectURL(blob);
		const anchor = document.createElement('a');
		anchor.href = url;
		anchor.download = 'gowind-mfa-backup-codes.txt';
		anchor.click();
		URL.revokeObjectURL(url);
	}

	onMount(() => {
		void load();
	});
</script>

{#snippet backupCodeGrid(codes: string[])}
	<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
		{#each codes as code (code)}
			<code class="rounded-md bg-muted px-2 py-1.5 text-center text-xs tracking-wider text-gowind-primary">
				{code}
			</code>
		{/each}
	</div>
{/snippet}

{#snippet backupCodeActions(codes: string[])}
	<div class="flex flex-wrap gap-2">
		<Button variant="outline" size="sm" onclick={() => void copyCodes(codes)}>
			{tc('mfa.backupCodesCopy')}
		</Button>
		<Button variant="outline" size="sm" onclick={() => downloadCodes(codes)}>
			{tc('mfa.backupCodesDownload')}
		</Button>
	</div>
{/snippet}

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
							<div class="flex flex-wrap items-center gap-2">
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

			<div class="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-background/60 px-3 py-2.5 text-xs">
				<span class="text-gowind-secondary">
					{tc('mfa.remainingBackupCodes')}:
					<strong class="text-gowind-primary">{backupRemaining}</strong>
				</span>
				{#if backupGeneratedAt}
					<span class="text-gowind-secondary">
						{tc('mfa.generatedAt')}: {formatTime(backupGeneratedAt)}
					</span>
				{/if}
				<Button
					variant="outline"
					size="sm"
					disabled={busy}
					onclick={() => {
						regenerateOpen = !regenerateOpen;
						regenerateCode = '';
					}}
				>
					{tc('mfa.regenerateBackupCodes')}
				</Button>
			</div>

			{#if regenerateOpen}
				<div class="mt-3 flex flex-col gap-2 rounded-lg border border-border p-3">
					<p class="text-xs leading-relaxed text-gowind-secondary">{tc('mfa.regenerateDesc')}</p>
					<div class="flex flex-wrap items-center gap-2">
						<Input
							class="w-48"
							placeholder={tc('mfa.regenerateCodePlaceholder')}
							maxlength={6}
							bind:value={regenerateCode}
						/>
						<Button
							size="sm"
							onclick={regenerateBackupCodes}
							disabled={busy || !regenerateCode.trim()}
						>
							{tc('mfa.regenerateSubmit')}
						</Button>
						<Button
							variant="ghost"
							size="sm"
							onclick={() => {
								regenerateOpen = false;
								regenerateCode = '';
							}}
						>
							{t('actions.cancel', undefined, { ns: 'common' })}
						</Button>
					</div>
				</div>
			{/if}

			{#if newBackupCodes.length > 0}
				<div class="mt-3 flex flex-col gap-2 rounded-lg border border-border p-3">
					<div class="text-xs font-medium text-gowind-primary">{tc('mfa.newBackupCodesTitle')}</div>
					<p class="text-xs leading-relaxed text-gowind-secondary">{tc('mfa.newBackupCodesNote')}</p>
					{@render backupCodeGrid(newBackupCodes)}
					<div class="flex flex-wrap items-center justify-between gap-2">
						{@render backupCodeActions(newBackupCodes)}
						<Button size="sm" onclick={() => (newBackupCodes = [])}>{tc('mfa.close')}</Button>
					</div>
				</div>
			{/if}
		{:else if !enrollOpen}
			<div class="mt-4 flex flex-col gap-2">
				<p class="text-sm text-gowind-secondary">{tc('mfa.bindDesc')}</p>
				<p class="text-xs leading-relaxed text-gowind-secondary">{tc('mfa.optionalHint')}</p>
				<div>
					<Button size="sm" onclick={startEnroll} disabled={busy}>{tc('mfa.bindBtn')}</Button>
				</div>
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
						{#if enrollBackupCodes.length > 0}
							<div class="mt-1 flex flex-col gap-2 rounded-lg border border-border p-3">
								<div class="text-xs font-medium text-gowind-primary">{tc('mfa.backupCodesTitle')}</div>
								<p class="text-xs leading-relaxed text-gowind-secondary">{tc('mfa.backupCodesDesc')}</p>
								{@render backupCodeGrid(enrollBackupCodes)}
								{@render backupCodeActions(enrollBackupCodes)}
								<p class="text-xs leading-relaxed text-gowind-secondary">{tc('mfa.backupCodesNote')}</p>
							</div>
						{/if}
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
									enrollBackupCodes = [];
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

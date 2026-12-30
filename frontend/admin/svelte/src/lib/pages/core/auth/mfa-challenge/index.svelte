<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { toast } from 'svelte-sonner';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { auth, verifyMfa } from '#lib/core/auth.svelte.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { resolveSafeRedirect } from '#lib/router/guards.js';

	let code = $state('');
	let mode = $state<'totp' | 'backup'>('totp');
	let submitting = $state(false);
	let formError = $state('');

	const redirectParam = $derived(page.url.searchParams.get('redirect') ?? '');
	const lt = (key: string) => t(key, undefined, { ns: 'login' });
	const subtitle = $derived(mode === 'totp' ? lt('mfaSubtitle') : lt('mfaBackupSubtitle'));
	const codeLabel = $derived(mode === 'totp' ? lt('mfaCode') : lt('mfaBackupCodeLabel'));
	const codePlaceholder = $derived(
		mode === 'totp' ? lt('mfaCodePlaceholder') : lt('mfaBackupCodePlaceholder'),
	);

	function safeRedirect(): string {
		return resolveSafeRedirect(redirectParam);
	}

	function switchMode(next: 'totp' | 'backup'): void {
		if (mode === next) return;
		mode = next;
		code = '';
		formError = '';
	}

	onMount(() => {
		if (!auth.mfaOperationId) {
			void goto('/auth/login', { replace: true });
		}
	});

	async function handleSubmit(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		if (submitting) return;
		const value = code.trim();
		if (mode === 'totp' && !/^\d{6}$/.test(value)) {
			formError = lt('mfaCodeFormatError');
			return;
		}
		if (mode === 'backup' && value.length < 8) {
			formError = lt('mfaBackupCodeFormatError');
			return;
		}
		formError = '';
		submitting = true;
		try {
			const result = await verifyMfa(value, mode);
			if (result.mfaRequired) return;
			toast.success(lt('loginSuccess'));
			await goto(safeRedirect(), { replace: true });
		} catch (error) {
			console.error('[MFA] verify failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			submitting = false;
		}
	}
</script>

<div class="mb-6 flex flex-col gap-1">
	<h1 class="text-xl font-semibold text-gowind-primary">{lt('mfaTitle')}</h1>
	<p class="text-sm text-gowind-secondary">{subtitle}</p>
</div>

<div class="mb-4 flex justify-center">
	<div
		class="inline-flex rounded-lg border border-border bg-muted/50 p-1"
		role="group"
		aria-label={lt('mfaModeLabel')}
	>
		<Button
			type="button"
			size="sm"
			variant={mode === 'totp' ? 'default' : 'ghost'}
			aria-pressed={mode === 'totp'}
			onclick={() => switchMode('totp')}
		>
			{lt('mfaTotpMode')}
		</Button>
		<Button
			type="button"
			size="sm"
			variant={mode === 'backup' ? 'default' : 'ghost'}
			aria-pressed={mode === 'backup'}
			onclick={() => switchMode('backup')}
		>
			{lt('mfaBackupMode')}
		</Button>
	</div>
</div>

<form class="flex flex-col gap-4" onsubmit={handleSubmit} novalidate>
	<div class="flex flex-col gap-1.5">
		<Label for="mfa-code">{codeLabel}</Label>
		<Input
			id="mfa-code"
			class={mode === 'backup' ? 'text-center tracking-wider' : 'text-center tracking-[0.35em]'}
			inputmode={mode === 'totp' ? 'numeric' : 'text'}
			autocomplete={mode === 'totp' ? 'one-time-code' : 'off'}
			maxlength={mode === 'totp' ? 6 : 16}
			placeholder={codePlaceholder}
			aria-invalid={formError ? 'true' : undefined}
			aria-describedby={formError ? 'mfa-code-error' : undefined}
			bind:value={code}
			oninput={() => {
				if (formError) formError = '';
			}}
		/>
		{#if formError}
			<p id="mfa-code-error" role="alert" class="text-xs text-destructive">{formError}</p>
		{/if}
	</div>
	<Button type="submit" class="w-full" disabled={submitting || code.trim().length === 0}>
		{submitting ? lt('submitting') : lt('mfaSubmit')}
	</Button>
	<a class="text-center text-xs text-primary hover:underline" href="/auth/login">
		{lt('backToLogin')}
	</a>
</form>

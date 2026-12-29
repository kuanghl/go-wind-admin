<script lang="ts">
	import { goto } from '$app/navigation';
	import { toast } from 'svelte-sonner';
	import { encryptPasswordEnvelope } from '@go-wind/admin-core';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { env } from '#lib/core/env.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { forgotPasswordRequest, resetPasswordByCodeRequest } from '#api/hooks/auth.js';

	let step = $state<1 | 2>(1);
	let identifier = $state('');
	let resetCode = $state('');
	let newPassword = $state('');
	let submitting = $state(false);

	const lt = (key: string) => t(key, undefined, { ns: 'login' });

	async function sendCode(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		if (submitting || !identifier.trim()) return;
		submitting = true;
		try {
			await forgotPasswordRequest(identifier.trim());
			toast.success(lt('sendCodeSuccess'));
			step = 2;
		} catch (error) {
			console.error('[ForgotPassword] send code failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			submitting = false;
		}
	}

	async function resetPassword(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		if (submitting || !resetCode.trim() || !newPassword) return;
		submitting = true;
		try {
			const encrypted = await encryptPasswordEnvelope(newPassword, env.passwordRsaPub);
			await resetPasswordByCodeRequest({
				identifier: identifier.trim(),
				code: resetCode.trim(),
				new_password: encrypted,
			});
			toast.success(lt('resetSuccess'));
			await goto('/auth/login', { replace: true });
		} catch (error) {
			console.error('[ForgotPassword] reset failed:', error);
			toast.error(getErrorMsg(error));
		} finally {
			submitting = false;
		}
	}
</script>

<div class="mb-6 flex flex-col gap-1">
	<h1 class="text-xl font-semibold text-gowind-primary">{lt('forgotTitle')}</h1>
	<p class="text-sm text-gowind-secondary">{lt('forgotSubtitle')}</p>
</div>

{#if step === 1}
	<form class="flex flex-col gap-4" onsubmit={sendCode}>
		<div class="flex flex-col gap-1.5">
			<Label for="forgot-identifier">{lt('identifier')}</Label>
			<Input
				id="forgot-identifier"
				type="email"
				autocomplete="email"
				placeholder={lt('identifierPlaceholder')}
				bind:value={identifier}
			/>
		</div>
		<Button type="submit" class="w-full" disabled={submitting || !identifier.trim()}>
			{submitting ? lt('submitting') : lt('sendCode')}
		</Button>
	</form>
{:else}
	<form class="flex flex-col gap-4" onsubmit={resetPassword}>
		<div class="flex flex-col gap-1.5">
			<Label for="forgot-code">{lt('resetCode')}</Label>
			<Input
				id="forgot-code"
				autocomplete="one-time-code"
				placeholder={lt('resetCodePlaceholder')}
				bind:value={resetCode}
			/>
		</div>
		<div class="flex flex-col gap-1.5">
			<Label for="forgot-password">{lt('newPassword')}</Label>
			<Input
				id="forgot-password"
				type="password"
				autocomplete="new-password"
				placeholder={lt('newPasswordPlaceholder')}
				bind:value={newPassword}
			/>
		</div>
		<Button type="submit" class="w-full" disabled={submitting || !resetCode.trim() || !newPassword}>
			{submitting ? lt('submitting') : lt('resetSubmit')}
		</Button>
	</form>
{/if}

<div class="mt-4 text-center">
	<a class="text-xs text-primary hover:underline" href="/auth/login">{lt('backToLogin')}</a>
</div>

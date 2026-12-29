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
	let submitting = $state(false);

	const redirectParam = $derived(page.url.searchParams.get('redirect') ?? '');
	const lt = (key: string) => t(key, undefined, { ns: 'login' });

	function safeRedirect(): string {
		return resolveSafeRedirect(redirectParam);
	}

	onMount(() => {
		if (!auth.mfaOperationId) {
			void goto('/auth/login', { replace: true });
		}
	});

	async function handleSubmit(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		if (submitting) return;
		submitting = true;
		try {
			const result = await verifyMfa(code.trim());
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
	<p class="text-sm text-gowind-secondary">{lt('mfaSubtitle')}</p>
</div>

<form class="flex flex-col gap-4" onsubmit={handleSubmit}>
	<div class="flex flex-col gap-1.5">
		<Label for="mfa-code">{lt('mfaCode')}</Label>
		<Input
			id="mfa-code"
			inputmode="numeric"
			autocomplete="one-time-code"
			placeholder={lt('mfaCodePlaceholder')}
			bind:value={code}
		/>
	</div>
	<Button type="submit" class="w-full" disabled={submitting || code.trim().length === 0}>
		{submitting ? lt('submitting') : lt('mfaSubmit')}
	</Button>
	<a class="text-center text-xs text-primary hover:underline" href="/auth/login">
		{lt('backToLogin')}
	</a>
</form>

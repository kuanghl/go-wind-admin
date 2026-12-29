<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { toast } from 'svelte-sonner';
	import { completeSsoLogin } from '#lib/core/auth.svelte.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { resolveSafeRedirect } from '#lib/router/guards.js';

	const lt = (key: string) => t(key, undefined, { ns: 'login' });

	onMount(async () => {
		const params = page.url.searchParams;
		const code = params.get('code');
		const state = params.get('state');
		const redirect = params.get('redirect') ?? '';
		if (!code || !state) {
			toast.error(lt('ssoFailed'));
			await goto('/auth/login', { replace: true });
			return;
		}
		try {
			await completeSsoLogin(code, state);
			toast.success(lt('loginSuccess'));
			await goto(resolveSafeRedirect(redirect), { replace: true });
		} catch (error) {
			console.error('[SSO] callback failed:', error);
			toast.error(getErrorMsg(error));
			await goto('/auth/login', { replace: true });
		}
	});
</script>

<div class="flex flex-col items-center gap-2 py-8 text-center">
	<div class="text-sm font-medium text-gowind-primary">{lt('ssoProcessing')}</div>
</div>

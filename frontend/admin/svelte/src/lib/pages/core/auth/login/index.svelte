<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { toast } from 'svelte-sonner';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import { login } from '#lib/core/auth.svelte.js';
	import { extractErrorReason, getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { fetchGenerateCaptcha, ssoEnabled, startSsoLogin } from '#api/hooks/auth.js';
	import { resolveSafeRedirect } from '#lib/router/guards.js';

	let username = $state('');
	let password = $state('');
	let tenantCode = $state('');
	let captchaValue = $state('');
	let captchaRequired = $state(false);
	let captchaId = $state('');
	let captchaImage = $state('');
	let captchaLoading = $state(false);
	let ssoOn = $state(false);
	let submitting = $state(false);
	let showPassword = $state(false);
	let formError = $state('');

	const redirectParam = $derived(page.url.searchParams.get('redirect') ?? '');
	const lt = (key: string) => t(key, undefined, { ns: 'login' });

	function safeRedirect(): string {
		return resolveSafeRedirect(redirectParam);
	}

	async function refreshCaptcha(): Promise<void> {
		captchaLoading = true;
		try {
			const resp = await fetchGenerateCaptcha();
			captchaId = resp.captchaId ?? '';
			captchaImage = resp.imageBase64 ?? '';
		} catch (error) {
			// 验证码拉取失败不阻断页面，登录时会再次校验
			console.error('[Login] fetch captcha failed:', error);
		} finally {
			captchaLoading = false;
		}
	}

	async function handleSubmit(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		if (submitting) return;
		formError = '';
		submitting = true;
		try {
			const result = await login(
				{ username: username.trim(), password, tenant_code: tenantCode.trim() || undefined },
				captchaRequired ? { id: captchaId, value: captchaValue } : undefined,
			);
			if (result.mfaRequired) {
				await goto('/auth/mfa-challenge');
				return;
			}
			toast.success(lt('loginSuccess'));
			await goto(safeRedirect(), { replace: true });
		} catch (error) {
			console.error('[Login] login failed:', error);
			const reason = extractErrorReason(error);
			if (reason === 'CAPTCHA_REQUIRED' && !captchaRequired) {
				captchaRequired = true;
			}
			if (captchaRequired || reason === 'CAPTCHA_REQUIRED' || reason === 'CAPTCHA_INVALID') {
				captchaValue = '';
				await refreshCaptcha();
			}
			formError = getErrorMsg(error);
		} finally {
			submitting = false;
		}
	}

	async function handleSso(): Promise<void> {
		try {
			await startSsoLogin();
		} catch (error) {
			console.error('[Login] start SSO failed:', error);
			formError = getErrorMsg(error);
		}
	}

	onMount(() => {
		ssoEnabled()
			.then((enabled) => (ssoOn = enabled))
			.catch((error) => console.error('[Login] detect SSO failed:', error));
	});
</script>

<div class="mb-6 flex flex-col gap-1">
	<h1 class="text-xl font-semibold tracking-tight text-gowind-primary">{lt('title')}</h1>
	<p class="text-sm text-gowind-secondary">{lt('subtitle')}</p>
</div>

<form class="flex flex-col gap-4" onsubmit={handleSubmit}>
	{#if formError}
		<div
			id="login-error"
			role="alert"
			class="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-xs text-[color:var(--gowind-danger-text)]"
		>
			<AppIcon name="circle-alert" size={15} class="mt-0.5 shrink-0" />
			<div class="min-w-0">
				<p class="font-medium">{lt('errorTitle')}</p>
				<p class="mt-0.5 leading-relaxed">{formError}</p>
			</div>
		</div>
	{/if}

	<div class="flex flex-col gap-1.5">
		<Label for="login-username">{lt('username')}</Label>
		<Input
			id="login-username"
			class="h-11 rounded-lg"
			autocomplete="username"
			placeholder={lt('usernamePlaceholder')}
			aria-invalid={formError ? 'true' : undefined}
			aria-describedby={formError ? 'login-error' : undefined}
			bind:value={username}
		/>
	</div>

	<div class="flex flex-col gap-1.5">
		<Label for="login-password">{lt('password')}</Label>
		<div class="relative">
			<Input
				id="login-password"
				class="h-11 rounded-lg pr-12"
				type={showPassword ? 'text' : 'password'}
				autocomplete="current-password"
				placeholder={lt('passwordPlaceholder')}
				aria-invalid={formError ? 'true' : undefined}
				aria-describedby={formError ? 'login-error' : undefined}
				bind:value={password}
			/>
			<button
				type="button"
				class="absolute top-1/2 right-0 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-lg text-gowind-secondary transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
				aria-label={showPassword ? lt('hidePassword') : lt('showPassword')}
				title={showPassword ? lt('hidePassword') : lt('showPassword')}
				onclick={() => (showPassword = !showPassword)}
			>
				<AppIcon name={showPassword ? 'eye-off' : 'eye'} size={16} />
			</button>
		</div>
	</div>

	<div class="flex flex-col gap-1.5">
		<Label for="login-tenant">{lt('tenantCode')}</Label>
		<Input
			id="login-tenant"
			class="h-11 rounded-lg"
			autocomplete="organization"
			placeholder={lt('tenantCodePlaceholder')}
			bind:value={tenantCode}
		/>
	</div>

	{#if captchaRequired}
		<div class="flex flex-col gap-1.5">
			<Label for="login-captcha">{lt('captcha')}</Label>
			<div class="flex items-center gap-2">
				<Input
					id="login-captcha"
					class="h-11 flex-1 rounded-lg"
					autocomplete="off"
					placeholder={lt('captchaPlaceholder')}
					bind:value={captchaValue}
				/>
				<button
					type="button"
					class="flex h-11 w-[132px] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-input bg-muted/40 text-xs text-gowind-secondary transition-colors duration-150 ease-out hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-60"
					aria-label={lt('captchaRefreshLabel')}
					title={lt('captchaRefreshLabel')}
					onclick={() => void refreshCaptcha()}
					disabled={captchaLoading}
				>
					{#if captchaImage}
						<img src={captchaImage} alt={lt('captcha')} width="132" height="44" class="h-full w-full object-contain" />
					{:else}
						{captchaLoading ? t('crud.loading', undefined, { ns: 'common' }) : lt('captchaRefresh')}
					{/if}
				</button>
			</div>
		</div>
	{/if}

	<Button type="submit" class="mt-1 h-11 w-full text-sm" disabled={submitting}>
		{submitting ? lt('submitting') : lt('submit')}
	</Button>

	{#if ssoOn}
		<Button type="button" variant="outline" class="h-11 w-full" onclick={handleSso}>
			{lt('ssoButton')}
		</Button>
	{/if}

	<div class="flex justify-end">
		<a
			class="rounded text-xs text-primary underline-offset-4 transition-colors duration-150 ease-out hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
			href="/auth/forgot-password"
		>
			{lt('forgotPassword')}
		</a>
	</div>
</form>

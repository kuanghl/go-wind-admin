<script lang="ts">
	import { onDestroy } from 'svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { auth, logout } from '#lib/core/auth.svelte.js';
	import { t } from '#lib/core/i18n.svelte.js';
	import { lockState, unlockScreen } from '#lib/stores/lock.svelte.js';
	import AppIcon from '#lib/components/AppIcon.svelte';

	const tc = (key: string) => t(key, undefined, { ns: 'common' });

	let now = $state(new Date());
	let showUnlockForm = $state(false);
	let password = $state('');
	let error = $state('');

	let timer: ReturnType<typeof setInterval> | null = null;

	$effect(() => {
		if (!lockState.locked) {
			showUnlockForm = false;
			password = '';
			error = '';
			if (timer) {
				clearInterval(timer);
				timer = null;
			}
			return;
		}
		now = new Date();
		timer = setInterval(() => {
			now = new Date();
		}, 1000);
		return () => {
			if (timer) {
				clearInterval(timer);
				timer = null;
			}
		};
	});

	onDestroy(() => {
		if (timer) clearInterval(timer);
	});

	const dateText = $derived(
		new Intl.DateTimeFormat('zh-CN', {
			year: 'numeric',
			month: '2-digit',
			day: '2-digit',
			weekday: 'long',
		}).format(now),
	);

	function toggleForm(): void {
		showUnlockForm = !showUnlockForm;
		password = '';
		error = '';
	}

	function submit(): void {
		if (!password) return;
		if (password === lockState.password) {
			unlockScreen();
		} else {
			error = tc('lockScreen.errorTip');
		}
	}

	async function backToLogin(): Promise<void> {
		unlockScreen();
		await logout();
	}
</script>

{#if lockState.locked}
	<div class="fixed inset-0 z-[2000] flex flex-col items-center justify-center gap-6 bg-background">
		{#if !showUnlockForm}
			<button
				type="button"
				class="flex cursor-pointer flex-col items-center gap-2 text-foreground"
				onclick={toggleForm}
			>
				<AppIcon name="lock" size={22} />
				<span class="text-sm text-gowind-secondary">{tc('lockScreen.unlock')}</span>
			</button>
			<div class="text-center">
				<div class="text-[120px] leading-none font-bold tracking-tight text-foreground">
					{String(now.getHours()).padStart(2, '0')}:{String(now.getMinutes()).padStart(2, '0')}
				</div>
				<div class="mt-2 text-sm text-gowind-secondary">{dateText}</div>
			</div>
		{:else}
			<div class="flex w-[min(320px,calc(100vw-32px))] flex-col items-center">
				<span
					class="flex size-16 items-center justify-center rounded-full bg-primary/10 text-xl font-semibold text-primary"
				>
					{(auth.userInfo?.nickname || auth.userInfo?.username || 'U').slice(0, 1).toUpperCase()}
				</span>
				<div class="mt-4 flex w-full flex-col gap-1.5">
					<label class="text-xs font-medium text-gowind-regular" for="lock-unlock-password">
						{tc('lockScreen.passwordLabel')}
					</label>
					<Input
						id="lock-unlock-password"
						class="h-11 rounded-lg"
						type="password"
						placeholder={tc('lockScreen.placeholder')}
						aria-invalid={error ? 'true' : undefined}
						bind:value={password}
						oninput={() => (error = '')}
						onkeydown={(event) => {
							if (event.key === 'Enter') submit();
						}}
					/>
				</div>
				{#if error}
					<div class="mt-2 w-full text-xs text-[color:var(--gowind-danger-text)]" role="alert">{error}</div>
				{/if}
				<Button class="mt-4 w-full" onclick={submit}>{tc('lockScreen.entry')}</Button>
				<Button variant="ghost" class="mt-2 w-full" onclick={backToLogin}>
					{tc('actions.logout')}
				</Button>
			</div>
		{/if}
	</div>
{/if}

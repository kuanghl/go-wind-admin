<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { auth } from '#lib/core/auth.svelte.js';
	import { t } from '#lib/core/i18n.svelte.js';

	let {
		open = $bindable(false),
		onSubmit,
	}: {
		open?: boolean;
		onSubmit: (password: string) => void;
	} = $props();

	const tc = (key: string) => t(key, undefined, { ns: 'common' });
	let password = $state('');
	let wasOpen = false;

	$effect(() => {
		if (open && !wasOpen) password = '';
		wasOpen = open;
	});

	function submit(): void {
		if (!password) return;
		onSubmit(password);
		open = false;
	}
</script>

{#if open}
	<div class="fixed inset-0 z-[2000] flex items-center justify-center bg-black/40 p-4">
		<div class="w-full max-w-[360px] rounded-xl border bg-card p-5 shadow-lg">
			<h2 class="text-base font-semibold">{tc('lockScreen.title')}</h2>
			<div class="mt-4 flex flex-col items-center gap-3">
				<span
					class="flex size-14 items-center justify-center rounded-full bg-primary/10 text-lg font-semibold text-primary"
				>
					{(auth.userInfo?.nickname || auth.userInfo?.username || 'U').slice(0, 1).toUpperCase()}
				</span>
				<div class="w-full">
					<Input
						type="password"
						placeholder={tc('lockScreen.placeholder')}
						bind:value={password}
						onkeydown={(event) => {
							if (event.key === 'Enter') submit();
						}}
					/>
				</div>
			</div>
			<div class="mt-4 flex justify-end gap-2">
				<Button variant="outline" onclick={() => (open = false)}>
					{tc('actions.cancel')}
				</Button>
				<Button onclick={submit} disabled={!password}>{tc('lockScreen.lock')}</Button>
			</div>
		</div>
	</div>
{/if}

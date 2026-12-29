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
	let dialogEl = $state<HTMLDivElement | null>(null);
	let restoreFocusTarget: HTMLElement | null = null;

	$effect(() => {
		const isOpen = open;
		if (isOpen && !wasOpen) {
			wasOpen = true;
			restoreFocusTarget =
				document.activeElement instanceof HTMLElement ? document.activeElement : null;
			password = '';
			queueMicrotask(() => dialogEl?.querySelector<HTMLInputElement>('input')?.focus());
			return () => {
				restoreFocusTarget?.focus?.();
			};
		}
		if (!isOpen) wasOpen = false;
	});

	function submit(): void {
		if (!password) return;
		onSubmit(password);
		open = false;
	}

	function handleKeydown(event: KeyboardEvent): void {
		if (!open) return;
		if (event.key === 'Escape') {
			event.preventDefault();
			open = false;
			return;
		}
		if (event.key !== 'Tab' || !dialogEl) return;
		const focusables = Array.from(
			dialogEl.querySelectorAll<HTMLElement>(
				'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
			),
		);
		if (focusables.length === 0) return;
		const first = focusables[0];
		const last = focusables[focusables.length - 1];
		if (event.shiftKey && document.activeElement === first) {
			event.preventDefault();
			last?.focus();
		} else if (!event.shiftKey && document.activeElement === last) {
			event.preventDefault();
			first?.focus();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
	<div class="fixed inset-0 z-[2000] flex items-center justify-center p-4">
		<button
			type="button"
			tabindex="-1"
			class="absolute inset-0 cursor-default bg-black/45"
			aria-label={tc('actions.close')}
			onclick={() => (open = false)}
		></button>
		<div
			bind:this={dialogEl}
			role="dialog"
			aria-modal="true"
			aria-labelledby="lock-modal-title"
			class="relative z-10 w-full max-w-[380px] rounded-xl border border-border bg-card p-5 text-card-foreground shadow-xl"
		>
			<h2 id="lock-modal-title" class="text-base font-semibold text-gowind-primary">
				{tc('lockScreen.title')}
			</h2>
			<div class="mt-4 flex flex-col items-center gap-3">
				<span
					class="flex size-14 items-center justify-center rounded-full bg-primary/10 text-lg font-semibold text-primary"
				>
					{(auth.userInfo?.nickname || auth.userInfo?.username || 'U').slice(0, 1).toUpperCase()}
				</span>
				<div class="flex w-full flex-col gap-1.5">
					<label class="text-xs font-medium text-gowind-regular" for="lock-modal-password">
						{tc('lockScreen.passwordLabel')}
					</label>
					<Input
						id="lock-modal-password"
						class="h-11 rounded-lg"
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

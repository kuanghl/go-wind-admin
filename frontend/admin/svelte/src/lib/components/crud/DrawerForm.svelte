<script lang="ts">
	import { toast } from 'svelte-sonner';
	import { untrack } from 'svelte';
	import type { Snippet } from 'svelte';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import DictSelect from './DictSelect.svelte';
	import { Label } from '#lib/components/ui/label/index.js';
	import AppIcon from '#lib/components/AppIcon.svelte';
	import { createDrawerCloseGuard } from '#lib/composables/use-drawer-close-guard.svelte.js';
	import { getErrorMsg } from '#lib/core/errors.js';
	import { t } from '#lib/core/i18n.svelte.js';

	export interface FormField {
		name: string;
		label: string;
		type?: 'text' | 'textarea' | 'number' | 'select' | 'switch' | 'dict' | 'date';
		dictType?: string;
		required?: boolean;
		placeholder?: string;
		options?: { label: string; value: string | number }[];
		disabled?: boolean;
	}

	let {
		open = $bindable(false),
		title,
		fields,
		initial,
		loading = false,
		submitLabel,
		onSubmit,
		onClosed,
		extra,
	}: {
		open?: boolean;
		title: string;
		fields: FormField[];
		initial?: Record<string, unknown> | null;
		loading?: boolean;
		submitLabel?: string;
		onSubmit: (values: Record<string, unknown>) => Promise<void>;
		onClosed?: () => void;
		extra?: Snippet<[Record<string, any>]>;
	} = $props();

	let values = $state<Record<string, any>>({});
	let baseline = $state('{}');
	let errors = $state<Record<string, string>>({});
	let wasOpen = false;
	let dialogEl = $state<HTMLDivElement | null>(null);
	let restoreFocusTarget: HTMLElement | null = null;
	let previousBodyOverflow = '';
	const guard = createDrawerCloseGuard();

	function defaultValues(): Record<string, unknown> {
		const out: Record<string, unknown> = {};
		for (const field of fields) {
			out[field.name] = '';
		}
		return out;
	}

	function resetForm(): void {
		values = { ...defaultValues(), ...(initial ?? {}) };
		baseline = JSON.stringify(values);
		errors = {};
		guard.markClean();
	}

	$effect(() => {
		const isOpen = open;
		if (isOpen && !wasOpen) {
			wasOpen = true;
			untrack(() => {
				restoreFocusTarget =
					document.activeElement instanceof HTMLElement ? document.activeElement : null;
				resetForm();
				previousBodyOverflow = document.body.style.overflow;
				document.body.style.overflow = 'hidden';
				queueMicrotask(() => {
					const first =
						dialogEl?.querySelector<HTMLElement>(
							'input:not([disabled]), textarea:not([disabled]), select:not([disabled])',
						) ??
						dialogEl?.querySelector<HTMLElement>('button:not([disabled])');
					(first ?? dialogEl)?.focus();
				});
			});
			return () => {
				untrack(() => {
					document.body.style.overflow = previousBodyOverflow;
					restoreFocusTarget?.focus?.();
				});
			};
		}
		if (!isOpen) wasOpen = false;
	});

	$effect(() => {
		if (open) {
			guard.setDirty(JSON.stringify(values) !== baseline);
		}
	});

	function performClose(): void {
		guard.markClean();
		open = false;
		onClosed?.();
	}

	/** 遮罩 / ESC / X / 取消 四条关闭路径统一入口 */
	function requestClose(): void {
		guard.requestClose(performClose);
	}

	function fieldErrorId(name: string): string {
		return `field-${name}-error`;
	}

	function clearFieldError(name: string): void {
		if (!errors[name]) return;
		const next = { ...errors };
		delete next[name];
		errors = next;
	}

	function focusableElements(): HTMLElement[] {
		if (!dialogEl) return [];
		return Array.from(
			dialogEl.querySelectorAll<HTMLElement>(
				'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
			),
		);
	}

	function handleKeydown(event: KeyboardEvent): void {
		if (!open || guard.confirmOpen) return;
		if (event.key === 'Escape') {
			event.preventDefault();
			requestClose();
			return;
		}
		if (event.key !== 'Tab') return;
		const focusables = focusableElements();
		if (focusables.length === 0) {
			event.preventDefault();
			dialogEl?.focus();
			return;
		}
		const first = focusables[0];
		const last = focusables[focusables.length - 1];
		const active = document.activeElement;
		if (event.shiftKey && (active === first || active === dialogEl)) {
			event.preventDefault();
			last?.focus();
		} else if (!event.shiftKey && active === last) {
			event.preventDefault();
			first?.focus();
		}
	}

	function normalizePayload(): Record<string, unknown> {
		const payload: Record<string, unknown> = {};
		const fieldNames = new Set(fields.map((field) => field.name));
		for (const field of fields) {
			const value = values[field.name];
			if (field.type === 'number') {
				payload[field.name] =
					value === '' || value === null || value === undefined ? undefined : Number(value);
			} else if (field.type === 'switch') {
				payload[field.name] = Boolean(value);
			} else {
				payload[field.name] = value;
			}
		}
		for (const [key, value] of Object.entries(values)) {
			if (fieldNames.has(key)) continue;
			payload[key] = value;
		}
		return payload;
	}

	function validate(): boolean {
		const next: Record<string, string> = {};
		for (const field of fields) {
			if (!field.required) continue;
			const value = values[field.name];
			if (value === '' || value === null || value === undefined) {
				next[field.name] = `${field.label}: ${t('validation.required', undefined, { ns: 'common' })}`;
			}
		}
		errors = next;
		const firstInvalid = fields.find((field) => next[field.name]);
		if (firstInvalid) {
			queueMicrotask(() => {
				dialogEl
					?.querySelector<HTMLElement>(`[data-field="${firstInvalid.name}"]`)
					?.focus();
			});
		}
		return Object.keys(next).length === 0;
	}

	async function handleSubmit(): Promise<void> {
		if (loading || !validate()) return;
		try {
			await onSubmit(normalizePayload());
			guard.markClean();
			open = false;
			onClosed?.();
		} catch (error) {
			console.error('[DrawerForm] submit failed:', error);
			const localMessage =
				error instanceof Error && error.message && !('response' in error)
					? error.message
					: '';
			toast.error(localMessage || getErrorMsg(error));
		}
	}
</script>

{#if open}
	<div class="fixed inset-0 z-40 flex justify-end">
		<button
			type="button"
			tabindex="-1"
			class="absolute inset-0 cursor-default bg-black/45"
			aria-label={t('actions.close', undefined, { ns: 'common' })}
			onclick={requestClose}
		></button>
		<div
			bind:this={dialogEl}
			role="dialog"
			aria-modal="true"
			aria-labelledby="drawer-form-title"
			class="drawer-panel-enter relative z-10 flex h-full w-full max-w-[480px] flex-col border-l border-border bg-popover text-popover-foreground shadow-xl sm:w-[480px]"
			tabindex="-1"
		>
			<div class="flex items-center justify-between gap-3 border-b border-border px-4 py-3.5 sm:px-5 sm:py-4">
				<h2 id="drawer-form-title" class="truncate text-base font-semibold text-gowind-primary">
					{title}
				</h2>
				<button
					type="button"
					class="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-gowind-secondary transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:size-8"
					aria-label={t('actions.close', undefined, { ns: 'common' })}
					onclick={requestClose}
				>
					<AppIcon name="x" size={17} />
				</button>
			</div>

			<form
				class="flex min-h-0 flex-1 flex-col"
				novalidate
				onsubmit={(event) => {
					event.preventDefault();
					void handleSubmit();
				}}
			>
				<div class="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
					<div class="flex flex-col gap-4">
						{#each fields as field (field.name)}
							<div class="flex flex-col gap-1.5">
								<Label for={`field-${field.name}`}>
									{field.label}
									{#if field.required}<span class="ml-0.5 text-destructive" aria-hidden="true">*</span>{/if}
								</Label>
								{#if field.type === 'textarea'}
									<Textarea
										id={`field-${field.name}`}
										data-field={field.name}
										placeholder={field.placeholder ?? ''}
										disabled={field.disabled}
										aria-required={field.required}
										aria-invalid={errors[field.name] ? 'true' : undefined}
										aria-describedby={errors[field.name] ? fieldErrorId(field.name) : undefined}
										bind:value={values[field.name]}
										oninput={() => clearFieldError(field.name)}
									/>
								{:else if field.type === 'select'}
									<select
										id={`field-${field.name}`}
										data-field={field.name}
										class="h-11 w-full rounded-lg border border-input bg-background px-3 text-base text-foreground transition-colors duration-150 ease-out outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 md:h-9 md:text-sm"
										disabled={field.disabled}
										aria-required={field.required}
										aria-invalid={errors[field.name] ? 'true' : undefined}
										aria-describedby={errors[field.name] ? fieldErrorId(field.name) : undefined}
										bind:value={values[field.name]}
										onchange={() => clearFieldError(field.name)}
									>
										<option value="">{t('crud.selectPlaceholder', undefined, { ns: 'common' })}</option>
										{#each field.options ?? [] as option (String(option.value))}
											<option value={option.value}>{option.label}</option>
										{/each}
									</select>
								{:else if field.type === 'switch'}
									<button
										type="button"
										id={`field-${field.name}`}
										data-field={field.name}
										role="switch"
										aria-checked={Boolean(values[field.name])}
										aria-label={field.label}
										aria-invalid={errors[field.name] ? 'true' : undefined}
										aria-describedby={errors[field.name] ? fieldErrorId(field.name) : undefined}
										class="relative inline-flex h-11 w-14 items-center rounded-full px-1 transition-colors duration-150 ease-out focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 sm:h-6 sm:w-10 {values[
											field.name
										]
											? 'bg-primary'
											: 'bg-input'}"
										disabled={field.disabled}
										onclick={() => {
											values[field.name] = !values[field.name];
											clearFieldError(field.name);
										}}
									>
										<span
											class="inline-block size-5 rounded-full bg-background shadow transition-transform duration-150 ease-out sm:size-4 {values[
												field.name
											]
												? 'translate-x-5 sm:translate-x-[18px]'
												: 'translate-x-0.5'}"
										></span>
									</button>
								{:else if field.type === 'dict'}
									<div data-field={field.name} oninput={() => clearFieldError(field.name)}>
										<DictSelect
											id={`field-${field.name}`}
											typeCode={field.dictType ?? ''}
											disabled={field.disabled}
											bind:value={values[field.name]}
										/>
									</div>
								{:else}
									<Input
										id={`field-${field.name}`}
										data-field={field.name}
										class="h-11 rounded-lg md:h-9"
										type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
										placeholder={field.placeholder ?? ''}
										disabled={field.disabled}
										aria-required={field.required}
										aria-invalid={errors[field.name] ? 'true' : undefined}
										aria-describedby={errors[field.name] ? fieldErrorId(field.name) : undefined}
										bind:value={values[field.name]}
										oninput={() => clearFieldError(field.name)}
									/>
								{/if}
								{#if errors[field.name]}
									<p id={fieldErrorId(field.name)} class="text-xs leading-snug text-[color:var(--gowind-danger-text)]" role="alert">
										{errors[field.name]}
									</p>
								{/if}
							</div>
						{/each}
						{#if extra}
							{@render extra(values)}
						{/if}
					</div>
				</div>

				<div class="flex justify-end gap-2 border-t border-border px-4 py-3.5 sm:px-5 sm:py-4">
					<Button variant="outline" class="flex-1 sm:flex-none" onclick={requestClose} disabled={loading}>
						{t('actions.cancel', undefined, { ns: 'common' })}
					</Button>
					<Button type="submit" class="flex-1 sm:flex-none" disabled={loading}>
						{loading ? t('actions.saving', undefined, { ns: 'common' }) : (submitLabel ?? t('actions.save', undefined, { ns: 'common' }))}
					</Button>
				</div>
			</form>
		</div>
	</div>
{/if}

<svelte:window onkeydown={handleKeydown} />

<AlertDialog.Root
	open={guard.confirmOpen}
	onOpenChange={(next: boolean) => {
		if (!next) guard.cancelDiscard();
	}}
>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>{title}</AlertDialog.Title>
			<AlertDialog.Description>
				{t('drawer.unsavedMessage', undefined, { ns: 'common' })}
			</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<Button variant="outline" onclick={() => guard.cancelDiscard()}>
				{t('drawer.continueEditing', undefined, { ns: 'common' })}
			</Button>
			<Button variant="destructive" onclick={() => guard.confirmDiscard()}>
				{t('drawer.discardButton', undefined, { ns: 'common' })}
			</Button>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>

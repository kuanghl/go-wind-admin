<script lang="ts">
	import { toast } from 'svelte-sonner';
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
	let wasOpen = false;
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
		guard.markClean();
	}

	$effect(() => {
		if (open && !wasOpen) resetForm();
		wasOpen = open;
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

	function handleKeydown(event: KeyboardEvent): void {
		if (event.key !== 'Escape' || !open || guard.confirmOpen) return;
		event.preventDefault();
		requestClose();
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
		// 额外区（权限树/字段权限/组织范围等）挂在 values 上，原样带入提交
		for (const [key, value] of Object.entries(values)) {
			if (fieldNames.has(key)) continue;
			payload[key] = value;
		}
		return payload;
	}

	async function handleSubmit(): Promise<void> {
		if (loading) return;
		for (const field of fields) {
			if (!field.required) continue;
			const value = values[field.name];
			if (value === '' || value === null || value === undefined) {
				toast.error(`${field.label}: ${t('validation.required', undefined, { ns: 'common' })}`);
				return;
			}
		}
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
		<div class="absolute inset-0 bg-black/40" role="presentation" onclick={requestClose}></div>
		<div
			role="dialog"
			aria-modal="true"
			aria-label={title}
			class="relative z-10 flex h-full w-[480px] max-w-[95vw] flex-col border-l border-border bg-popover text-popover-foreground shadow-lg"
			tabindex="-1"
		>
			<div class="flex items-center justify-between border-b border-border px-5 py-4">
				<h2 class="text-base font-semibold">{title}</h2>
				<button
					type="button"
					class="rounded-md p-1 text-gowind-secondary transition-colors hover:bg-muted hover:text-foreground"
					aria-label={t('actions.close', undefined, { ns: 'common' })}
					onclick={requestClose}
				>
					<AppIcon name="x" size={16} />
				</button>
			</div>

			<div class="flex-1 overflow-y-auto px-5 py-4">
				<div class="flex flex-col gap-4">
					{#each fields as field (field.name)}
						<div class="flex flex-col gap-1.5">
							<Label for={`field-${field.name}`}>
								{field.label}
								{#if field.required}<span class="text-destructive">*</span>{/if}
							</Label>
							{#if field.type === 'textarea'}
								<Textarea
									id={`field-${field.name}`}
									placeholder={field.placeholder ?? ''}
									disabled={field.disabled}
									bind:value={values[field.name]}
								/>
							{:else if field.type === 'select'}
								<select
									id={`field-${field.name}`}
									class="h-8 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
									disabled={field.disabled}
									bind:value={values[field.name]}
								>
									<option value="">—</option>
									{#each field.options ?? [] as option (String(option.value))}
										<option value={option.value}>{option.label}</option>
									{/each}
								</select>
							{:else if field.type === 'switch'}
								<button
									type="button"
									id={`field-${field.name}`}
									role="switch"
									aria-checked={Boolean(values[field.name])}
									aria-label={field.label}
									class="relative inline-flex h-5 w-9 items-center rounded-full transition-colors {values[
										field.name
									]
										? 'bg-primary'
										: 'bg-input'} disabled:opacity-50"
									disabled={field.disabled}
									onclick={() => (values[field.name] = !values[field.name])}
								>
									<span
										class="inline-block size-4 rounded-full bg-background transition-transform {values[
											field.name
										]
											? 'translate-x-[18px]'
											: 'translate-x-0.5'}"
									></span>
								</button>
							{:else if field.type === 'dict'}
								<DictSelect
									id={`field-${field.name}`}
									typeCode={field.dictType ?? ''}
									disabled={field.disabled}
									bind:value={values[field.name]}
								/>
							{:else}
								<Input
									id={`field-${field.name}`}
									type={field.type === 'number' ? 'number' : field.type === 'date' ? 'date' : 'text'}
									placeholder={field.placeholder ?? ''}
									disabled={field.disabled}
									bind:value={values[field.name]}
								/>
							{/if}
						</div>
					{/each}
					{#if extra}
						{@render extra(values)}
					{/if}
				</div>
			</div>

			<div class="flex justify-end gap-2 border-t border-border px-5 py-4">
				<Button variant="outline" onclick={requestClose} disabled={loading}>
					{t('actions.cancel', undefined, { ns: 'common' })}
				</Button>
				<Button onclick={handleSubmit} disabled={loading}>
					{submitLabel ?? t('actions.save', undefined, { ns: 'common' })}
				</Button>
			</div>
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

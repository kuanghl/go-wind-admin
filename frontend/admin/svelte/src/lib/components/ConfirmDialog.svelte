<script lang="ts">
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { t } from '#lib/core/i18n.svelte.js';

	let {
		open = $bindable(false),
		title,
		description = '',
		confirmText,
		loading = false,
		onConfirm,
	}: {
		open?: boolean;
		title: string;
		description?: string;
		confirmText?: string;
		loading?: boolean;
		onConfirm: () => void | Promise<void>;
	} = $props();
</script>

<AlertDialog.Root bind:open>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>{title}</AlertDialog.Title>
			{#if description}
				<AlertDialog.Description>{description}</AlertDialog.Description>
			{/if}
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<Button variant="outline" onclick={() => (open = false)} disabled={loading}>
				{t('actions.cancel', undefined, { ns: 'common' })}
			</Button>
			<Button variant="destructive" onclick={onConfirm} disabled={loading}>
				{confirmText ?? t('actions.confirm', undefined, { ns: 'common' })}
			</Button>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
